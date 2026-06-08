# slimpng

> Fast PNG compression in your terminal.

Compress PNG files using `pngquant` lossy color quantization — typically **50–80% smaller** with near-invisible quality loss.

## Install

```bash
npm install -g slimpng
```

## Usage

```bash
# Single file  →  creates image.min.png alongside original
slimpng image.png

# Multiple files
slimpng a.png b.png c.png

# Entire directory (recursive)
slimpng ./images/

# Custom output directory
slimpng ./images/ -o ./compressed/

# Custom quality (0–100, default 80)
slimpng image.png -q 60

# Process more files at once (default 4)
slimpng ./images/ -c 8

# Overwrite originals
slimpng ./images/ --replace
```

## Options

| Flag | Description | Default |
|------|-------------|---------|
| `-o, --output <dir>` | Output directory | alongside source |
| `-q, --quality <n>` | Quality 0–100 | `80` |
| `-c, --concurrency <n>` | Files to process at once | `4` |
| `-r, --replace` | Overwrite original files | `false` |
| `--no-banner` | Suppress ASCII banner | — |

## License

MIT
