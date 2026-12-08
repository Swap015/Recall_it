
import {
    FileText,
    Brain,
    Video ,
    ExternalLink,
} from "lucide-react";

// Convert seconds into readable timestamps
const formatTimestamp = (seconds) => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
        : `${minutes}:${String(secs).padStart(2, "0")}`;
};

const SourceCard = ({ source }) => {
    let Icon;
    let title;
    let description;
    let iconColor;
    let timestampUrl = null;

    switch (source.sourceType) {
        case "pdf":
            Icon = FileText;
            title = source.documentTitle || "PDF Document";
            description = `Page ${source.pageNumber ?? "Unknown"}`;
            iconColor = "text-indigo-400";
            break;

        case "memory":
            Icon = Brain;
            title = source.memoryTopic || "Saved Memory";
            description = "Saved memory";
            iconColor = "text-violet-400";
            break;

        case "youtube":
            Icon = Video ;
            title = source.videoTitle || "YouTube Video";
            description = `Watch at ${formatTimestamp(source.startTime)}`;
            iconColor = "text-red-400";

            // Generate timestamp link, including for older messages
            try {
                const url = new URL(
                    source.timestampUrl || source.videoUrl
                );

                if (
                    url.protocol === "https:" &&
                    ["www.youtube.com", "youtube.com", "youtu.be", "m.youtube.com"]
                        .includes(url.hostname)
                ) {
                    url.searchParams.set(
                        "t",
                        `${Math.max(0, Math.floor(Number(source.startTime) || 0))}s`
                    );

                    timestampUrl = url.toString();
                }
            } catch {
                timestampUrl = null;
            }

            break;

        default:
            return null;
    }

    const cardContent = (
        <>
            <Icon size={17} className={`shrink-0 ${iconColor}`} />

            <div className="min-w-0 flex-1">
                <p
                    title={title}
                    className="max-w-[220px] truncate text-xs font-medium text-slate-300"
                >
                    {title}
                </p>

                <p className="mt-1 text-[10px] text-slate-500">
                    {description} · Source [{source.sourceNumber}]
                </p>
            </div>

            {timestampUrl && (
                <ExternalLink
                    size={13}
                    className="shrink-0 text-slate-500 transition group-hover:text-indigo-400"
                />
            )}
        </>
    );

    const cardClass =
        "group flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 transition hover:border-indigo-400/30 hover:bg-indigo-500/[0.05]";

    // Clickable YouTube citation
    if (timestampUrl) {
        return (
            <a
                href={timestampUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cardClass}
            >
                {cardContent}
            </a>
        );
    }

    // PDF and memory citations
    return (
        <div className={cardClass}>
            {cardContent}
        </div>
    );
};

export default SourceCard;
