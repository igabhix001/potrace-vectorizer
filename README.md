# Potrace Vectorizer API

A production-grade REST API backend for converting black-and-white PNG images into SVG using Potrace. Features async job processing, Cloudinary storage, and automatic 60-minute SVG cleanup.

## Features

- **Async Processing**: Non-blocking vectorization with job status tracking
- **Multiple Input Sources**: Accept images from URLs or local file paths
- **Image Preprocessing**: Grayscale conversion, thresholding, noise reduction
- **Potrace Vectorization**: High-quality bitmap-to-SVG conversion
- **Cloudinary Storage**: Automatic upload with secure URLs
- **Auto-Cleanup**: SVGs automatically deleted after 60 minutes
- **Production-Ready**: Rate limiting, validation, logging, health checks

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Client    │────▶│   Express   │────▶│   BullMQ    │
│             │◀────│   Server    │     │   Queue     │
└─────────────┘     └─────────────┘     └──────┬──────┘
                                               │
                    ┌─────────────┐     ┌──────▼──────┐
                    │  Cloudinary │◀────│   Worker    │
                    │   Storage   │     │  (Potrace)  │
                    └─────────────┘     └──────┬──────┘
                                               │
                    ┌─────────────┐     ┌──────▼──────┐
                    │   MongoDB   │◀────│   Cleanup   │
                    │  (Jobs DB)  │     │   Worker    │
                    └─────────────┘     └─────────────┘
```

### Processing Flow

1. **POST /api/v1/vectorize** → Creates job record → Enqueues to BullMQ → Returns jobId
2. **Worker** → Downloads/reads image → Preprocesses → Potrace → Uploads to Cloudinary → Schedules cleanup
3. **Cleanup Worker** → Runs at `delete_at` time → Deletes from Cloudinary → Updates job status
4. **GET /api/v1/vectorize/:jobId** → Returns job status and SVG URL when ready

### 60-Minute Auto-Delete Flow

```
Job Completed
     │
     ▼
Set delete_at = now + 60 min
     │
     ▼
Schedule BullMQ delayed job
     │
     ▼
[60 minutes pass]
     │
     ▼
Cleanup worker triggers
     │
     ▼
Delete from Cloudinary (with retries)
     │
     ▼
Mark job as "deleted"
```

**Reliability Features:**
- Delayed jobs via BullMQ ensure cleanup even if server restarts
- Periodic scanner catches any missed deletions
- Exponential backoff retries (up to 5 attempts)
- Idempotent deletion (handles already-deleted resources)

## API Endpoints

### POST /api/v1/vectorize

Create a new vectorization job.

**Request Body:**
```json
{
  "source_type": "url",
  "image_url": "https://example.com/image.png",
  "options": {
    "threshold": 128,
    "turdSize": 2,
    "turnPolicy": "minority",
    "alphaMax": 1,
    "optCurve": true,
    "optTolerance": 0.2,
    "color": "#000000",
    "background": "#FFFFFF"
  }
}
```

Or with local file path:
```json
{
  "source_type": "path",
  "image_path": "/tmp/image.png"
}
```

**Response (202 Accepted):**
```json
{
  "success": true,
  "data": {
    "jobId": "job_abc123DEF456"
  },
  "requestId": "req_xyz789"
}
```

### GET /api/v1/vectorize/:jobId

Get job status and result.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "jobId": "job_abc123DEF456",
    "status": "completed",
    "progress": 100,
    "svgUrl": "https://res.cloudinary.com/xxx/image/upload/vectorized-svgs/svg_job_abc123DEF456.svg",
    "publicId": "vectorized-svgs/svg_job_abc123DEF456",
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:05.000Z",
    "deleteAt": "2024-01-15T11:30:05.000Z"
  },
  "requestId": "req_xyz789"
}
```

**Job Statuses:**
- `pending` - Job created, waiting to be processed
- `processing` - Currently being vectorized
- `completed` - SVG ready, URL available
- `failed` - Processing failed (check `error` field)
- `deleted` - SVG has been deleted from Cloudinary
- `deletion_failed` - Cleanup failed (will retry)

### DELETE /api/v1/vectorize/:jobId

Manually delete a job and its SVG.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "message": "Job deleted successfully"
  },
  "requestId": "req_xyz789"
}
```

### GET /health

Health check endpoint.

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-15T10:30:00.000Z",
    "version": "1.0.0",
    "services": {
      "database": "up",
      "redis": "up",
      "cloudinary": "up"
    }
  }
}
```

### GET /health/ready

Kubernetes readiness probe.

### GET /health/live

Kubernetes liveness probe.

### GET /health/stats

Job statistics.

## Vectorization Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `threshold` | number (0-255) | 128 | Binarization threshold |
| `turdSize` | number (0-100) | 2 | Suppress speckles up to this size |
| `turnPolicy` | string | "minority" | Corner handling: black, white, left, right, minority, majority |
| `alphaMax` | number (0-4) | 1 | Corner threshold |
| `optCurve` | boolean | true | Optimize curves |
| `optTolerance` | number (0-1) | 0.2 | Curve optimization tolerance |
| `color` | string | "#000000" | SVG fill color (hex) |
| `background` | string | - | SVG background color (hex) |

## Setup

### Prerequisites

- Node.js 18+
- MongoDB 7+
- Redis 7+
- Cloudinary account

### Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
# Server
NODE_ENV=development
PORT=3000
HOST=0.0.0.0

# MongoDB
MONGODB_URI=mongodb://localhost:27017/potrace-vectorizer

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Cloudinary (required)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLOUDINARY_FOLDER=vectorized-svgs

# Processing
MAX_FILE_SIZE_MB=10
ALLOWED_FILE_PATHS=/tmp,/uploads
SVG_EXPIRY_MINUTES=60

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100

# Cleanup
CLEANUP_INTERVAL_MS=60000
CLEANUP_BATCH_SIZE=50
CLEANUP_MAX_RETRIES=3

# Logging
LOG_LEVEL=info
```

### Local Development

```bash
# Install dependencies
npm install

# Start MongoDB and Redis (using Docker)
docker-compose up -d mongo redis

# Run API server (development)
npm run dev

# Run worker (separate terminal)
npm run dev:worker
```

### Production Build

```bash
# Build TypeScript
npm run build

# Start API server
npm start

# Start worker (separate process)
npm run start:worker
```

### Docker Deployment

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f api worker

# Scale workers
docker-compose up -d --scale worker=3
```

## Project Structure

```
potrace-vectorizer/
├── src/
│   ├── config/           # Environment configuration
│   ├── controllers/      # HTTP request handlers
│   ├── middleware/       # Express middleware
│   ├── models/           # Mongoose models
│   ├── queues/           # BullMQ queue definitions
│   ├── repositories/     # Data access layer
│   ├── routes/           # API route definitions
│   ├── services/         # Business logic
│   │   ├── cloudinary/   # Cloudinary upload/delete
│   │   ├── image/        # Image preprocessing
│   │   ├── job/          # Job orchestration
│   │   └── vectorizer/   # Potrace conversion
│   ├── types/            # TypeScript types
│   ├── utils/            # Helpers (logger, errors, file)
│   ├── validators/       # Zod schemas
│   ├── workers/          # BullMQ job processors
│   ├── app.ts            # Express app setup
│   ├── server.ts         # API server entry
│   └── worker.ts         # Worker entry
├── tests/                # Unit tests
├── docker-compose.yml
├── Dockerfile
├── package.json
└── tsconfig.json
```

## Security Features

- **Helmet**: Security headers
- **CORS**: Cross-origin resource sharing
- **Rate Limiting**: Per-IP request limits
- **Path Traversal Protection**: Validates file paths against allowlist
- **File Size Limits**: Configurable max upload size
- **Input Validation**: Zod schema validation
- **Request IDs**: Correlation IDs for tracing

## Error Handling

All errors return consistent JSON:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [...]
  },
  "requestId": "req_xyz789"
}
```

**Error Codes:**
- `VALIDATION_ERROR` (400) - Invalid request data
- `NOT_FOUND` (404) - Job not found
- `CONFLICT` (409) - Job already deleted
- `RATE_LIMIT_EXCEEDED` (429) - Too many requests
- `PROCESSING_ERROR` (500) - Vectorization failed
- `EXTERNAL_SERVICE_ERROR` (502) - Cloudinary/download error

## Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

## Example Usage

### cURL

```bash
# Create job from URL
curl -X POST http://localhost:3000/api/v1/vectorize \
  -H "Content-Type: application/json" \
  -d '{
    "source_type": "url",
    "image_url": "https://example.com/logo.png"
  }'

# Check job status
curl http://localhost:3000/api/v1/vectorize/job_abc123DEF456

# Delete job
curl -X DELETE http://localhost:3000/api/v1/vectorize/job_abc123DEF456

# Health check
curl http://localhost:3000/health
```

### JavaScript/TypeScript

```typescript
const response = await fetch('http://localhost:3000/api/v1/vectorize', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    source_type: 'url',
    image_url: 'https://example.com/logo.png',
    options: { threshold: 150 }
  })
});

const { data } = await response.json();
const jobId = data.jobId;

// Poll for completion
let job;
do {
  await new Promise(r => setTimeout(r, 1000));
  const res = await fetch(`http://localhost:3000/api/v1/vectorize/${jobId}`);
  job = (await res.json()).data;
} while (job.status === 'pending' || job.status === 'processing');

console.log('SVG URL:', job.svgUrl);
```

## License

MIT
