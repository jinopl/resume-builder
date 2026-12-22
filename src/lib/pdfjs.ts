import { GlobalWorkerOptions } from 'pdfjs-dist';
// Vite bundles this as a .js worker file, so any static host serves it correctly.
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker';

// One shared worker for the preview, thumbnails and PDF import.
if (!GlobalWorkerOptions.workerPort) GlobalWorkerOptions.workerPort = new PdfWorker();

export { getDocument } from 'pdfjs-dist';
