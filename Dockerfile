# Oxigen release to ship for Oxigen solutions (see docs/oxigen.md). The judge
# parses its error messages, so run the tests before moving this. Try another
# with --build-arg OXIGEN_VERSION=<tag> from
# https://hub.docker.com/r/javanhut/oxigen.
ARG OXIGEN_VERSION=0.2.3

# Oxigen's release image: a static binary plus its standard library
FROM docker.io/javanhut/oxigen:${OXIGEN_VERSION} AS oxigen

# Stage 1: Build Go binary
FROM golang:1.27 AS builder

WORKDIR /app

# Copy go.mod first for better layer caching
COPY go.mod ./

# Copy source code
COPY . .

# Build static binary
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o dsatutor ./cmd/tutor

# Stage 2: Runtime with Python and Oxigen for sandbox execution
FROM python:3.12-slim-bookworm

WORKDIR /app

# oxigen finds its stdlib at <prefix>/lib/oxigen/stdlib next to <prefix>/bin
COPY --from=oxigen /usr/local/bin/oxigen /usr/local/bin/oxigen
COPY --from=oxigen /usr/local/lib/oxigen/stdlib /usr/local/lib/oxigen/stdlib

# Piper voice for the lesson narration endpoint (/api/tts, see docs/tts.md).
# Any voice listed by `python3 -m piper.download_voices` works here.
ARG PIPER_VOICE=en_US-lessac-medium
RUN pip install --no-cache-dir piper-tts==1.8.0
# Its own layer, with retries, so a flaky download doesn't repeat the install
RUN mkdir -p /app/voices && \
    for attempt in 1 2 3 4 5; do \
        python3 -m piper.download_voices ${PIPER_VOICE} --data-dir /app/voices --force-redownload && exit 0; \
        echo "voice download failed (attempt $attempt)" >&2; sleep 5; \
    done; exit 1
ENV DSATUTOR_TTS_VOICE=/app/voices/${PIPER_VOICE}.onnx

# Copy the binary from builder stage
COPY --from=builder /app/dsatutor /app/dsatutor

# Learner code runs in here: never as root. nobody owns nothing in the image.
USER 65534:65534

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
    CMD ["python3", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/', timeout=4)"]

# Run unprivileged: the sandbox's rlimits (no fork, no file writes) don't
# bind root, and a learner's code should never run as root anyway.
RUN useradd --system --uid 10001 --home-dir /app tutor
USER tutor

# Expose default port. Inside the container the app listens on all
# interfaces; publish it on loopback only (docker-compose.yml does).
EXPOSE 8080

# Run the application
ENTRYPOINT ["/app/dsatutor"]
CMD ["-serve", "-addr=:8080"]
