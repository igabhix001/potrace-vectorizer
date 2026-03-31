import { customAlphabet } from 'nanoid';

// URL-safe alphabet without ambiguous characters
const alphabet = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';

const generateJobId = customAlphabet(alphabet, 12);
const generateRequestId = customAlphabet(alphabet, 16);

export function createJobId(): string {
  return `job_${generateJobId()}`;
}

export function createRequestId(): string {
  return `req_${generateRequestId()}`;
}
