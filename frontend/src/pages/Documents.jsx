
import { useEffect, useState } from "react";
import {
    FileText,
    Upload,
    Trash2,
    X,
    Loader2,
    RefreshCw,
} from "lucide-react";

import api from "../services/api";

const Documents = () => {
    const [documents, setDocuments] = useState([]);
    const [selectedDocument, setSelectedDocument] = useState(null);

    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Fetch all uploaded documents
    const fetchDocuments = async () => {
        try {
            setError("");

            const response = await api.get("/documents");

            setDocuments(response.data.documents);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to fetch documents."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, []);

    // Upload PDF
    const handleUpload = async (e) => {
        e.preventDefault();

        if (!file) {
            setError("Please select a PDF file.");
            return;
        }

        const formData = new FormData();
        formData.append("pdf", file);

        try {
            setUploading(true);
            setUploadProgress(0);
            setError("");
            setSuccess("");

            const response = await api.post(
                "/documents/upload",
                formData,
                {
                    onUploadProgress: (event) => {
                        if (event.total) {
                            const progress = Math.round(
                                (event.loaded * 100) / event.total
                            );

                            setUploadProgress(progress);
                        }
                    },
                }
            );

            setSuccess(response.data.message);
            setFile(null);

            // Refresh document list
            await fetchDocuments();

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "PDF upload failed."
            );
        } finally {
            setUploading(false);
            setUploadProgress(0);
        }
    };

    // View document and extracted chunks
    const handleView = async (documentId) => {
        try {
            setError("");

            const response = await api.get(
                `/documents/${documentId}`
            );

            setSelectedDocument(response.data);

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to fetch document details."
            );
        }
    };

    // Delete document
    const handleDelete = async (documentId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this document and its extracted data?"
        );

        if (!confirmed) return;

        try {
            setError("");
            setSuccess("");

            await api.delete(`/documents/${documentId}`);

            setDocuments((prev) =>
                prev.filter((doc) => doc._id !== documentId)
            );

            if (selectedDocument?.document?._id === documentId) {
                setSelectedDocument(null);
            }

            setSuccess("Document deleted successfully.");

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to delete document."
            );
        }
    };

    const formatFileSize = (bytes) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) {
            return `${(bytes / 1024).toFixed(1)} KB`;
        }

        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    return (
        <div className="min-h-screen bg-slate-950 p-6 text-white md:p-8">

            {/* Header */}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">
                        My Documents
                    </h1>

                    <p className="mt-1 text-sm text-slate-400">
                        Upload and manage your knowledge documents.
                    </p>
                </div>

                <button
                    onClick={fetchDocuments}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {/* Messages */}
            {error && (
                <div className="mb-5 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                    {error}
                    <button onClick={() => setError("")}>
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="mb-5 flex items-center justify-between rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-400">
                    {success}
                    <button onClick={() => setSuccess("")}>
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Upload section */}
            <div className="mb-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
                <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-lg bg-indigo-500/15 p-3 text-indigo-400">
                        <Upload size={22} />
                    </div>

                    <div>
                        <h2 className="font-semibold">
                            Upload a PDF
                        </h2>

                        <p className="text-sm text-slate-400">
                            Add a document to your personal knowledge base.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleUpload}>
                    <label className="mb-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 p-8 transition hover:border-indigo-500">
                        <FileText
                            size={35}
                            className="mb-3 text-indigo-400"
                        />

                        <span className="text-sm font-medium">
                            {file ? file.name : "Choose a PDF file"}
                        </span>

                        <span className="mt-2 text-xs text-slate-500">
                            Maximum file size: 10 MB
                        </span>

                        <input
                            type="file"
                            accept=".pdf,application/pdf"
                            className="hidden"
                            disabled={uploading}
                            onChange={(e) => {
                                const selectedFile = e.target.files?.[0];

                                setFile(selectedFile || null);
                                setError("");
                            }}
                        />
                    </label>

                    {uploading && (
                        <div className="mb-4">
                            <div className="mb-2 flex justify-between text-xs text-slate-400">
                                <span>Uploading PDF...</span>
                                <span>{uploadProgress}%</span>
                            </div>

                            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                                <div
                                    className="h-full rounded-full bg-indigo-500 transition-all"
                                    style={{
                                        width: `${uploadProgress}%`,
                                    }}
                                />
                            </div>

                            <p className="mt-2 text-xs text-slate-400">
                                The server will process the PDF after the upload finishes.
                            </p>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={uploading || !file}
                        className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {uploading ? (
                            <>
                                <Loader2
                                    size={17}
                                    className="animate-spin"
                                />
                                Processing...
                            </>
                        ) : (
                            <>
                                <Upload size={17} />
                                Upload PDF
                            </>
                        )}
                    </button>
                </form>
            </div>

            {/* Documents list */}
            <div className="mb-8">
                <h2 className="mb-4 text-lg font-semibold">
                    Uploaded Documents ({documents.length})
                </h2>

                {loading ? (
                    <p className="text-sm text-slate-400">
                        Loading documents...
                    </p>
                ) : documents.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center">
                        <FileText
                            size={35}
                            className="mx-auto mb-3 text-slate-500"
                        />

                        <p className="font-medium">
                            No documents yet
                        </p>

                        <p className="mt-1 text-sm text-slate-400">
                            Upload your first PDF to get started.
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {documents.map((doc) => (
                            <div
                                key={doc._id}
                                className="rounded-xl border border-slate-800 bg-slate-900 p-5"
                            >
                                <div className="mb-4 flex items-start justify-between">
                                    <div className="rounded-lg bg-indigo-500/15 p-3 text-indigo-400">
                                        <FileText size={23} />
                                    </div>

                                    <span className={`rounded-full px-3 py-1 text-xs ${doc.status === "completed"
                                        ? "bg-green-500/10 text-green-400"
                                        : doc.status === "failed"
                                            ? "bg-red-500/10 text-red-400"
                                            : "bg-yellow-500/10 text-yellow-400"
                                        }`}>
                                        {doc.status}
                                    </span>
                                </div>

                                <h3 className="truncate font-semibold">
                                    {doc.title}
                                </h3>

                                <p className="mt-1 truncate text-xs text-slate-500">
                                    {doc.originalFileName}
                                </p>

                                <div className="my-4 flex gap-4 text-xs text-slate-400">
                                    <span>{doc.totalPages} pages</span>
                                    <span>
                                        {formatFileSize(doc.fileSize)}
                                    </span>
                                </div>

                                <div className="flex gap-2 border-t border-slate-800 pt-4">
                                    <button
                                        onClick={() => handleView(doc._id)}
                                        className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600/15 py-2 text-sm text-indigo-400 hover:bg-indigo-600/25"
                                    >

                                        View
                                    </button>

                                    <button
                                        onClick={() => handleDelete(doc._id)}
                                        className="rounded-lg bg-red-500/10 px-4 text-red-400 hover:bg-red-500/20"
                                        title="Delete document"
                                    >
                                        <Trash2 size={17} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Selected document details */}
            {selectedDocument && (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                            <h2 className="font-semibold">
                                {selectedDocument.document.title}
                            </h2>

                            <p className="mt-1 text-xs text-slate-400">
                                {selectedDocument.totalChunks} extracted chunks
                            </p>
                        </div>

                        <button
                            onClick={() => setSelectedDocument(null)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="space-y-4">
                        {selectedDocument.chunks.map((chunk) => (
                            <div
                                key={chunk.chunkIndex}
                                className="rounded-lg border border-slate-800 bg-slate-950 p-4"
                            >
                                <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                                    <span>
                                        Chunk {chunk.chunkIndex + 1}
                                    </span>

                                    <span>
                                        Page {chunk.pageNumber}
                                    </span>
                                </div>

                                <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                                    {chunk.text}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Documents;
