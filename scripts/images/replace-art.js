#!/usr/bin/env node
/**
 * Replaces the art of cards that already have an image (a remake run), the way the factory
 * uploads new art (scripts/factory/cloudinary-upload.js), but for slugs that already own an asset.
 *
 *   node scripts/images/replace-art.js --run <name> --source <dir> [--slugs a,b]   # prepare + upload
 *   node scripts/images/replace-art.js --run <name> --apply-urls                   # queue + rewrite
 *   node scripts/images/replace-art.js --run <name> --verify                       # URL check only
 *
 * `--source` holds the QC-passed full-size images as `<slug>.jpeg|jpg|png`. The run's record is
 * factory/remakes/<run>/uploads.json.
 *
 * Upload, for each slug:
 *   1. The card's current asset is read from its `image_url`. Cloudinary must hold no other asset
 *      on the slug, since update-cloudinary-urls.js keeps the OLDEST asset per slug.
 *   2. The old local files (generated_images/<slug>.*, downsampled_generated_images/<slug>.jpg)
 *      move to <images>/_replaced/<run>/; the new image is archived in generated_images/ and
 *      downsampled (scripts/images/downsample.py).
 *   3. It is uploaded under a NEW public_id `<slug>_<6 chars>` (never an overwrite: an overwrite
 *      destroys the old original and leaves players' cached copies stale under the same URL).
 *      The etag is checked, then the original is fetched back and its sha256 compared.
 *
 * --apply-urls, once every slug is verified:
 *   - queues each OLD public_id in compare-app/cloudinary_delete_list.json. Nothing is deleted:
 *     that stays a human decision (delete_old_cloudinary.js). The queue is what stops
 *     update-cloudinary-urls.js giving the slug back to the old asset;
 *   - rewrites only these slugs' `image_url`, swapping the public_id in place so the transform
 *     segment and the rest of each file are untouched;
 *   - then runs the --verify check: against HEAD, the only `image_url`s that changed are these
 *     slugs', and each now names its new public_id.
 *
 * Credentials come from .env. The fetch-back reads the original with no transformation, so it
 * mints no derived asset (docs/cloudinary-cost-controls.md).
 */

require('dotenv').config();

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const {
  DELETE_LIST,
  DOWNSAMPLED_DIR,
  GENERATED_DIR,
  IMAGES_DIR,
  REPO_ROOT,
} = require('../factory/config');
const { parseArgs, readJson, run, writeJson } = require('../factory/cli');
const { imageUrls, stemOf } = require('../factory/cloudinary-upload');

const EXTS = ['.jpeg', '.jpg', '.png'];
const EVENTS_DIR = path.join(REPO_ROOT, 'public', 'events');
const hash = (algo, bytes) => crypto.createHash(algo).update(bytes).digest('hex');
const publicIdOf = (url) => url.split('/').pop().split('?')[0];

function suffix() {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(crypto.randomBytes(6), (b) => alphabet[b % alphabet.length]).join('');
}

function cloudinary() {
  const sdk = require('cloudinary').v2;
  if (!process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    throw new Error('Cloudinary credentials are missing from .env');
  }
  sdk.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'dscb8inz1',
    api_key: process.env.CLOUDINARY_API_KEY.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
    secure: true,
  });
  return sdk;
}

/** Every event file but the manifest, deprecated.json included. */
const eventFiles = () =>
  fs.readdirSync(EVENTS_DIR).filter((f) => f.endsWith('.json') && f !== 'manifest.json');

function currentUrls() {
  return imageUrls(eventFiles().map((f) => readJson(path.join(EVENTS_DIR, f))));
}

function sourceFile(dir, slug) {
  for (const ext of EXTS) {
    const file = path.join(dir, `${slug}${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

async function upload(args) {
  const runDir = path.join(REPO_ROOT, 'factory', 'remakes', args.run);
  const uploadsFile = path.join(runDir, 'uploads.json');
  const uploads = fs.existsSync(uploadsFile) ? readJson(uploadsFile) : {};
  const source = path.resolve(args.source);
  const slugs = args.slugs
    ? args.slugs.split(',')
    : fs
        .readdirSync(source)
        .filter((f) => EXTS.includes(path.extname(f)))
        .map((f) => path.basename(f, path.extname(f)));
  const urls = currentUrls();
  const sdk = cloudinary();
  const replacedDir = path.join(IMAGES_DIR, '_replaced', args.run);

  for (const slug of slugs) {
    const file = sourceFile(source, slug);
    if (!file) throw new Error(`${slug}: no image in ${source}`);
    const sourceSha = hash('sha256', fs.readFileSync(file));
    const done = uploads[slug];
    if (done && done.verified) {
      if (done.source_sha256 !== sourceSha) {
        throw new Error(`${slug}: already uploaded from a different source image; resolve by hand`);
      }
      console.log(`${slug}: already uploaded as ${done.public_id}`);
      continue;
    }

    // 1: the card's current asset, and nothing else on the slug.
    const url = urls.get(slug);
    if (!url) throw new Error(`${slug}: no event with this name has an image_url`);
    const oldId = done ? done.old_public_id : publicIdOf(url);
    if (stemOf(oldId) !== slug) throw new Error(`${slug}: its image_url names ${oldId}`);
    const listed = await sdk.api.resources({ type: 'upload', prefix: slug, max_results: 100 });
    const onSlug = listed.resources.map((r) => r.public_id).filter((id) => stemOf(id) === slug);
    const foreign = onSlug.filter((id) => id !== oldId && (!done || id !== done.public_id));
    if (!onSlug.includes(oldId)) throw new Error(`${slug}: ${oldId} is not on Cloudinary`);
    if (foreign.length) {
      throw new Error(`${slug}: Cloudinary also has ${foreign.join(', ')}; resolve that first`);
    }

    // 2: set the old local files aside, archive the new one, downsample it.
    fs.mkdirSync(replacedDir, { recursive: true });
    for (const [dir, tag] of [
      [GENERATED_DIR, 'generated'],
      [DOWNSAMPLED_DIR, 'downsampled'],
    ]) {
      for (const ext of EXTS) {
        const old = path.join(dir, `${slug}${ext}`);
        if (!fs.existsSync(old)) continue;
        if (hash('sha256', fs.readFileSync(old)) === sourceSha) continue; // a re-run
        const dest = path.join(replacedDir, tag, `${slug}${ext}`);
        if (fs.existsSync(dest)) throw new Error(`${slug}: ${dest} already exists`);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.renameSync(old, dest);
      }
    }
    const archived = path.join(GENERATED_DIR, `${slug}${path.extname(file)}`);
    fs.copyFileSync(file, archived);
    execFileSync(
      'python3',
      [
        path.join(REPO_ROOT, 'scripts', 'images', 'downsample.py'),
        '--input',
        GENERATED_DIR,
        '--output',
        DOWNSAMPLED_DIR,
        '--slugs',
        slug,
        '--force',
      ],
      { stdio: ['ignore', 'ignore', 'inherit'] }
    );

    // 3: upload under a new id, then prove the bytes.
    const local = path.join(DOWNSAMPLED_DIR, `${slug}.jpg`);
    const bytes = fs.readFileSync(local);
    const sha = hash('sha256', bytes);
    const publicId = done ? done.public_id : `${slug}_${suffix()}`;
    const result = await sdk.uploader.upload(local, {
      public_id: publicId,
      overwrite: Boolean(done),
      resource_type: 'image',
      unique_filename: false,
      use_filename: false,
    });
    if (result.etag !== hash('md5', bytes)) {
      throw new Error(`${slug}: Cloudinary's etag ${result.etag} does not match the file sent`);
    }
    const original = `https://res.cloudinary.com/${sdk.config().cloud_name}/image/upload/v${result.version}/${result.public_id}.${result.format}`;
    const response = await fetch(original);
    if (!response.ok) throw new Error(`${slug}: fetching ${original} gave HTTP ${response.status}`);
    if (hash('sha256', Buffer.from(await response.arrayBuffer())) !== sha) {
      throw new Error(`${slug}: the bytes fetched back differ from the bytes uploaded`);
    }

    uploads[slug] = {
      public_id: result.public_id,
      old_public_id: oldId,
      version: result.version,
      bytes: bytes.length,
      sha256: sha,
      source_sha256: sourceSha,
      verified: true,
      uploaded_at: new Date().toISOString(),
    };
    writeJson(uploadsFile, uploads);
    console.log(
      `${slug}: ${oldId} -> ${result.public_id} (${(bytes.length / 1024).toFixed(0)} KB, verified)`
    );
  }
}

function verify(uploads) {
  const head = new Map();
  const git = (a) =>
    execFileSync('git', a, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const files = git(['ls-tree', '--name-only', 'HEAD:public/events'])
    .split('\n')
    .filter((f) => f.endsWith('.json') && f !== 'manifest.json');
  for (const [k, v] of imageUrls(
    files.map((f) => JSON.parse(git(['show', `HEAD:public/events/${f}`])))
  ))
    head.set(k, v);
  const now = currentUrls();
  const problems = [];
  for (const [name, url] of head) {
    const after = now.get(name);
    if (uploads[name]) {
      if (!after || publicIdOf(after) !== uploads[name].public_id)
        problems.push(`${name}: image_url does not name ${uploads[name].public_id}`);
    } else if (after !== url)
      problems.push(`${name}: image_url changed, but it is not in this run`);
  }
  for (const name of now.keys()) if (!head.has(name)) problems.push(`${name}: gained an image_url`);
  if (problems.length) throw new Error(`URL check failed:\n  ${problems.join('\n  ')}`);
  console.log(
    `URL check passed: ${Object.keys(uploads).length} image_url(s) replaced, no other changed`
  );
}

function applyUrls(args) {
  const uploadsFile = path.join(REPO_ROOT, 'factory', 'remakes', args.run, 'uploads.json');
  const uploads = readJson(uploadsFile);
  const unverified = Object.keys(uploads).filter((s) => !uploads[s].verified);
  if (unverified.length) throw new Error(`not verified: ${unverified.join(', ')}`);

  // Queue the old assets. Nothing is deleted here.
  const queue = fs.existsSync(DELETE_LIST) ? readJson(DELETE_LIST) : [];
  const queued = new Set(queue.map((e) => e.public_id));
  for (const [slug, u] of Object.entries(uploads)) {
    if (!queued.has(u.old_public_id)) queue.push({ name: slug, public_id: u.old_public_id });
  }
  writeJson(DELETE_LIST, queue);

  // Swap the public_id in each slug's image_url, in place.
  const texts = new Map(
    eventFiles().map((f) => [f, fs.readFileSync(path.join(EVENTS_DIR, f), 'utf8')])
  );
  for (const [slug, u] of Object.entries(uploads)) {
    const needle = `/${u.old_public_id}?`;
    const hits = [...texts].filter(([, t]) => t.split(needle).length - 1 > 0);
    const count = hits.reduce((n, [, t]) => n + t.split(needle).length - 1, 0);
    if (count === 0 && [...texts.values()].some((t) => t.includes(`/${u.public_id}?`))) continue;
    if (count !== 1) throw new Error(`${slug}: ${needle} appears ${count} times in the catalogue`);
    const [file, text] = hits[0];
    texts.set(file, text.replace(needle, `/${u.public_id}?`));
  }
  for (const [file, text] of texts) {
    const target = path.join(EVENTS_DIR, file);
    if (fs.readFileSync(target, 'utf8') !== text) fs.writeFileSync(target, text);
  }
  verify(uploads);
}

async function main() {
  const args = parseArgs(process.argv.slice(2), ['apply-urls', 'verify']);
  if (!args.run) throw new Error('--run <name> is required');
  if (args.verify)
    verify(readJson(path.join(REPO_ROOT, 'factory', 'remakes', args.run, 'uploads.json')));
  else if (args['apply-urls']) applyUrls(args);
  else {
    if (!args.source) throw new Error('--source <dir> is required');
    await upload(args);
  }
}

run(main);
