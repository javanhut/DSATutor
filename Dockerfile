# Oxigen release to ship for Oxigen solutions (see docs/oxigen.md). latest
# tracks the newest release; build with --pull so a cached copy isn't reused.
# Pin one with --build-arg OXIGEN_VERSION=<tag> from
# https://hub.docker.com/r/javanhut/oxigen.
ARG OXIGEN_VERSION=latest

# Oxigen's release image: a static binary plus its standard library
FROM docker.io/javanhut/oxigen:${OXIGEN_VERSION} AS oxigen

# Stage 1: Build Go binary
FROM golang:1.25-bookworm AS builder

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
RUN pip install --no-cache-dir piper-tts && \
    mkdir -p /app/voices && \
    python3 -m piper.download_voices ${PIPER_VOICE} --data-dir /app/voices
ENV DSATUTOR_TTS_VOICE=/app/voices/${PIPER_VOICE}.onnx

# Copy the binary from builder stage
COPY --from=builder /app/dsatutor /app/dsatutor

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
