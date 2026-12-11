# Audiobook Forge

![Version](https://img.shields.io/badge/version-v1.3.0-d92a3d?style=for-the-badge)
![Platform](https://img.shields.io/badge/platform-Windows%20%2B%20Mac%20%2B%20Docker-fff4f4?style=for-the-badge&labelColor=2a0d0d&color=8c3131)
![License](https://img.shields.io/badge/license-MIT-fff4f4?style=for-the-badge&labelColor=2a0d0d&color=8c3131)

![Audiobook Forge logo](docs/readme-assets/audiobook-forge-logo.png)

Audiobook Forge is a Windows and Apple Silicon Mac desktop application, plus a single-user Docker web application, for generating audiobook subtitle files with [Audiobookshelf](https://github.com/advplyr/audiobookshelf) integration.

It is built for users who want a focused workflow for selecting books, choosing a Whisper model, queueing subtitle jobs, and generating `.srt` files that can be saved locally or uploaded back into Audiobookshelf automatically.

## Built With AI

Audiobook Forge was built almost entirely through AI-assisted development.

I am not a professional developer, and this project exists because modern AI tools made it possible to design, build, and iterate on an idea that otherwise would have been out of reach.

## Why Audiobook Forge Exists

Audiobookshelf already does the hard work of organizing, hosting, and serving audiobook libraries. Audiobook Forge does not try to replace it.

Instead, Audiobook Forge helps create subtitle files for workflows such as:

- subtitle generation for books that do not already include `.srt` files
- accessibility-focused listening workflows
- read-along playback with subtitle-capable companion apps
- subtitle prep before sending books into a subtitle-first player experience
- library cleanup for books missing subtitle support

## Features

- Generate `.srt` subtitle files from local audiobook files
- Generate `.vtt`, `.lrc`, and karaoke-style `.elrc` (enhanced LRC) companion outputs
- Browse and queue books directly from an Audiobookshelf library
- Automatically upload generated subtitles back to Audiobookshelf when possible
- Save subtitles locally for standalone or fallback workflows
- Pick Whisper models from a streamlined desktop UI
- Keep queued, running, completed, failed, and cancelled jobs in one place
- Show whole-run progress, current task progress, elapsed time, and live transcription text
- Split subtitle output across multi-file audiobooks
- Add optional EPUB context to improve vocabulary and proper-name recognition
- Run one universal Docker image on CPU-only or NVIDIA CUDA hosts
- Upload audiobook files through the authenticated web interface with resumable chunks
- Automatically fall back from classified CUDA failures to CPU without discarding completed segments
- Download and safely clean up application-managed uploads, checkpoints, and results

## Interface Preview

![Audiobook Forge interface preview](docs/readme-assets/interface-preview.png)

## Quick Start

### Windows Release

Windows, Mac, and Docker share one version. Published releases include these Windows assets on [GitHub Releases](https://github.com/JCDeSantis/audiobookforge/releases):

- a Windows installer
- a portable `win-unpacked.zip` build that can be extracted and run from a folder

Recommended install flow:

1. Download the latest release from [GitHub Releases](https://github.com/JCDeSantis/audiobookforge/releases).
2. Choose either:
   - the installer if you want a normal Windows install
   - the unpacked zip if you want a portable folder-based run
3. Launch Audiobook Forge.
4. Open `Settings`.
5. Enter your Audiobookshelf server URL, username, and password, then sign in.
6. Pick a default Whisper model.
7. Select either local audiobook files or a book from Audiobookshelf.
8. Queue the job and let Audiobook Forge generate the subtitles.

Model guidance:

- `Large V3 Turbo` (`large-v3-turbo-q5_0`, about 547 MB) is the practical default for most users because it keeps the current Whisper Turbo quality/speed profile with a much smaller download.
- `Large V3 Turbo (Full)` (`large-v3-turbo`, about 1.51 GB) is available when maximum full-precision output matters more than disk, memory, and CPU/GPU time.
- Smaller models (`tiny`, `base`, `small`, `medium`) can be useful for quick tests or slower machines, but should be checked against audiobook narration quality before batch processing a library.

Portable build note:

- after extracting the portable zip, run `audiobook-forge.exe` from the unpacked folder

### Mac Release (Apple Silicon)

Download the `mac-arm64-unsigned.dmg` or matching ZIP from the same release. The app includes its native transcription tools and needs no Apple account. It is ad-hoc signed for Apple Silicon execution, **not Developer ID signed or notarized**; macOS may require approval through System Settings → Privacy & Security → Open Anyway on first launch.

See the [Mac installation guide](docs/macos.md) for install steps, checksums, and the separate desktop/browser sessions. Intel Mac installers are not included. Linux users should use the Docker runtime below.

### Docker Web Runtime

The Docker runtime uses the same product and queue workflow through an authenticated browser interface. It supports browser uploads and Audiobookshelf sources, one processing worker, automatic CUDA selection, CPU fallback, result downloads, retention, and managed cleanup.

Requirements: an **amd64 Linux host**, Docker Engine, and Docker Compose v2. NVIDIA use requires Compose **2.30.0 or newer**, NVIDIA Container Toolkit, and a compatible driver. No GPU is needed for CPU transcription.

1. From the same [GitHub release](https://github.com/JCDeSantis/audiobookforge/releases), download `compose.yml`, `compose.gpu.yml`, and `release.env` into a new directory. Rename `release.env` to `.env`; it pins the matching image version.
2. In that directory, create a login password file (Linux shell):

   ```sh
   mkdir -p secrets
   chmod 700 secrets
   printf '%s' 'replace-with-a-long-unique-password' > secrets/web_password.txt
   chmod 644 secrets/web_password.txt
   ```

   The private directory protects the host copy. The file must be readable by the container's non-root user because Compose bind-mounts it as a secret.

3. Download and start the published image:

   ```sh
   docker compose pull
   docker compose up -d --no-build
   docker compose ps
   ```

4. Open `http://localhost:3000` on the host, or `http://<server-address>:3000` from your trusted LAN. Sign in with your password, choose a model, then upload audio or connect Audiobookshelf in Settings. Put remote/public access behind HTTPS.

The image is `ghcr.io/jcdesantis/audiobookforge:<version>` (image versions have **no leading `v`**). `/data` persists in a named Docker volume across container upgrades. Back it up before upgrading; do not remove the volume to update the app.

For NVIDIA, use the same pinned image with the GPU override:

```sh
docker compose -f compose.yml -f compose.gpu.yml up -d --no-build
```

Check the release notes for NVIDIA qualification. When the optional hardware test is skipped, CUDA is included but unverified on real hardware for that release; CPU is the validated path. Select **Force CPU** in Settings to use it explicitly.

To upgrade, back up `/data`, change `ABF_VERSION` in `.env` to the next published version, and repeat `docker compose pull` and `docker compose up -d --no-build` (include the GPU override if used).

See the [Docker deployment guide](docs/docker.md) for CPU/GPU Compose commands, NVIDIA requirements, HTTPS and Audiobookshelf networking, backups, upgrades, and troubleshooting.

## How To Use It

### Audiobookshelf Workflow

1. Open `Settings`.
2. Enter your Audiobookshelf URL.
3. Sign in with your Audiobookshelf username and password.
4. Open the Audiobookshelf browser from the source picker.
5. Filter or sort books, especially with `No SRT first`.
6. Select the book you want.
7. Confirm the Whisper model and optional EPUB context.
8. Add the book to the queue.
9. Let Audiobook Forge transcribe and upload the subtitles back to Audiobookshelf.

### Local File Workflow

1. Choose `Browse Files`.
2. Pick one or more `.m4b` or `.mp3` files.
3. Choose an output folder.
4. Pick a Whisper model.
5. Optionally attach an EPUB.
6. Add the job to the queue.
7. Collect the generated `.srt` files from the selected output folder.

## Subtitle Formats

| Format | Extension | Timing |
| ------ | --------- | ------ |
| SubRip | `.srt` | Sentence-level cues |
| WebVTT | `.vtt` | Sentence-level cues |
| LRC | `.lrc` | One timestamp per cue (line highlighting) |
| Enhanced LRC (karaoke) | `.elrc` | One timestamp per cue **and** per word |

The enhanced LRC variant uses the A2 karaoke extension: every line carries its
line timestamp plus an inline `<mm:ss.cc>` tag before each word and a trailing
tag marking the last word's end:

```
[00:00.00]<00:00.13> chaos<00:00.38> in<00:00.52> your<00:00.83> life,<00:01.18> the<00:01.61> at<00:02.40> times<00:02.47> completely<00:03.51> disorganized,<00:07.88>
```

Players that support enhanced LRC can therefore highlight word-by-word during
playback; players that only know plain LRC ignore the inline tags and still
time the line correctly.

Word timings come from whisper.cpp's full JSON token timestamps, which are
requested automatically for jobs that select `elrc`. In the Docker web runtime
word timings survive checkpointing and are split correctly across multi-file
audiobooks when uploading to Audiobookshelf. The Windows desktop runtime
currently falls back to line-level timing for `elrc` output (identical to plain
`.lrc`); choose `lrc` there unless you need the file naming.

Note: Audiobookshelf stores uploaded subtitle files but its web player does not
currently render enhanced LRC word highlighting; use a compatible player.

## Security And Privacy Notes

- Your Audiobookshelf password is sent to your server only during sign-in and is never stored
- Windows stores returned access and refresh tokens through the OS credential store using `keytar`
- Docker encrypts returned Audiobookshelf session tokens at rest with AES-256-GCM and a persistent server secret
- Authentication tokens are not written into the app settings JSON file as plaintext
- Public Audiobookshelf URLs require HTTPS; validated private/LAN and Docker-network HTTP destinations show a warning
- Docker requires a single-user web password and uses signed HTTP-only sessions, CSRF/origin checks, request limits, and login throttling
- Generated subtitles may be saved locally as a fallback if an Audiobookshelf upload fails

## AI Transcription Disclaimer

Audiobook Forge generates subtitles using Whisper-based speech-to-text tooling.

That means subtitle output can include mistakes such as:

- incorrect words
- punctuation errors
- timing drift
- missed speaker changes
- misheard names, places, or invented terms

Generated subtitles should be reviewed before being treated as authoritative, especially for accessibility-sensitive, educational, archival, or public-facing use.

## Companion App

If you want a subtitle-first listening surface after generating subtitle files, see [Spoken Page](https://github.com/JCDeSantis/spoken-page).

Spoken Page is the playback-side companion app for Audiobookshelf users who want synced subtitle-aware listening, while Audiobook Forge focuses on creating the subtitle files themselves.

## How It Works

Audiobook Forge uses one React renderer with Electron and authenticated HTTP adapters. Windows packages it as an Electron desktop app; Docker serves the same interface from a Node web runtime. Shared persistence, artifacts, subtitle formats, uploads, queue behavior, and compute fallback rules keep the two runtimes aligned.

That pipeline is responsible for:

- storing the Audiobookshelf session tokens in the OS credential manager
- browsing Audiobookshelf libraries through Electron IPC
- downloading Whisper binaries and model files when needed
- preparing, segmenting, and transcribing audiobook audio
- splitting subtitles across multi-part books
- uploading generated subtitles back into Audiobookshelf when supported

## Benchmarking Subtitle Accuracy

Use the lightweight SRT scorer when comparing models or backend changes:

```sh
npm run score:srt -- --reference path/to/reference.txt --srt path/to/transcript.srt
```

The script prints word error rate, edit count, and word counts as JSON so model tests can be compared consistently across audiobook samples.

## Release Automation

This repo includes coordinated GitHub Actions automation for Windows, unsigned Apple Silicon Mac, and CPU/CUDA Docker builds:

- validation workflow: [.github/workflows/ci.yml](.github/workflows/ci.yml)
- release workflow: [.github/workflows/release.yml](.github/workflows/release.yml)

Release behavior:

- Pushes and pull requests run validation
- An exact `v<package version>` tag builds Windows installer/portable assets, unsigned Apple Silicon DMG/ZIP assets, and validates the universal Docker image
- Stable publication requires Windows and browser validation, packaged Mac startup and CPU transcription, CPU image startup and real transcription, and security scanning
- Real NVIDIA qualification is optional; enable it only when a self-hosted `linux`, `x64`, `nvidia` runner is available. If enabled, it must pass before publication
- Tag pushes validate only; stable publication requires an explicit approved workflow dispatch
- The workflow promotes the exact tested Docker digest to version/SHA tags, retaining SBOM and provenance, and publishes Windows assets, Compose files, checksums, and license records
- See the [release acceptance matrix](docs/release-acceptance.md) for required evidence and rollback rules

### Maintainer release steps

1. Merge the release workflow into the default branch (`master`) so **Actions → Coordinated Release → Run workflow** is available. Confirm Actions can write repository contents and packages. The built-in `GITHUB_TOKEN` is used; no Docker Hub account is required.
2. Complete the acceptance checklist, update `package.json` and `package-lock.json` to a new unused version, and commit the release candidate. Create and push its exact `v<version>` tag. Never move an existing release tag.
3. The tag run builds Windows and unsigned Mac downloads plus a Docker candidate, runs the required checks, and leaves stable releases unpublished. Review its Windows, Mac, and security artifacts. No Apple signing/notarization credentials are needed.
4. Run **Publish Validated Release** with the immutable tag and the successful Coordinated Release run ID. It requires the Mac job too, and reuses the exact Windows/Mac artifacts and tested Docker digest without rebuilding. NVIDIA qualification remains recorded as skipped when no GPU runner was used.
5. Verify the Windows and Mac downloads and the versioned image are available. On the first GHCR publication, set the package visibility to **Public** in its GitHub package settings so users can pull without signing in.

Validation runs push temporary `candidate-<run>-<attempt>` images; users should install published version tags. GitHub Releases and GHCR cannot be updated atomically: the workflow stages Windows assets in a draft, promotes the tested versioned image, publishes the release, and finally updates `latest`. If the final channel update fails, rerun that failed job; the versioned release remains usable.

## Credits

Audiobook Forge is built specifically to work with Audiobookshelf, and this project would not exist without it.

- Audiobookshelf GitHub: [advplyr/audiobookshelf](https://github.com/advplyr/audiobookshelf)
- Audiobookshelf site: [audiobookshelf.org](https://www.audiobookshelf.org/)
- whisper.cpp GitHub: [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp)
- OpenAI Whisper GitHub: [openai/whisper](https://github.com/openai/whisper)

Audiobookshelf provides the library, media, and subtitle attachment infrastructure that Audiobook Forge builds on top of.

whisper.cpp provides the local transcription engine and downloadable runtime used for subtitle generation inside the app.

OpenAI Whisper provides the original Whisper model family and model weights that whisper.cpp-compatible workflows are based on.

## Notes

- Audiobook Forge expects an existing Audiobookshelf server when using ABS integration
- Local file transcription works without Audiobookshelf upload
- Audiobook Forge is a companion tool for Audiobookshelf, not a replacement for it
- Audiobook Forge is not affiliated with or endorsed by the Audiobookshelf project

## License

MIT License. See [LICENSE](LICENSE).

For third-party attribution notes, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
