# NebulaVM Docker executable

**Docker version:** 1.0.0 Alpha

Build from the repository root:

```bash
docker build -f docker/Dockerfile -t nebulavm:local .
```

Run assembly from a command-line argument:

```bash
printf 'LDA 40\nLDB 2\nADD\nHLT\n' | docker run --rm -i nebulavm:local -
```

Pipe assembly text from stdin:

```bash
printf 'LDA 42\nHLT\n' | docker run --rm -i nebulavm:local -
```
