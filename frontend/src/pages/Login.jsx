
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import api, { waitForPendingRefresh } from "../services/api";
import { useAuth } from "../context/useAuth";

import {
    Brain,
    Mail,
    Lock,
    ArrowRight,
    Eye,
    EyeOff,
    Loader2,
    AlertCircle,
    FileText,
    Video,
    BookOpen,
    Search,
    Sparkles,
    Lightbulb,
} from "lucide-react";

// ==========================================
// KNOWLEDGE NETWORK
// ==========================================

const KnowledgeNetwork = () => {
    const nodes = [
        {
            x: 110,
            y: 65,
            icon: FileText,
            label: "Documents",
        },
        {
            x: 390,
            y: 65,
            icon: Video,
            label: "Videos",
        },
        {
            x: 65,
            y: 180,
            icon: BookOpen,
            label: "Memories",
        },
        {
            x: 435,
            y: 180,
            icon: Search,
            label: "Search",
        },
        {
            x: 135,
            y: 300,
            icon: Lightbulb,
            label: "Ideas",
        },
        {
            x: 365,
            y: 300,
            icon: Sparkles,
            label: "AI Recall",
        },
    ];

    const centerX = 250;
    const centerY = 180;

    return (
        <svg
            viewBox="0 0 500 365"
            preserveAspectRatio="xMidYMid meet"
            className="mx-auto block h-full w-full max-w-[540px]"
            aria-hidden="true"
        >
            <defs>
                <radialGradient id="networkGlow">
                    <stop
                        offset="0%"
                        stopColor="#6366F1"
                        stopOpacity="0.12"
                    />

                    <stop
                        offset="100%"
                        stopColor="#6366F1"
                        stopOpacity="0"
                    />
                </radialGradient>
            </defs>

            {/* Subtle background glow */}
            <circle
                cx={centerX}
                cy={centerY}
                r="175"
                fill="url(#networkGlow)"
            />

            {/* Orbital rings */}
            {[65, 110, 155].map((radius) => (
                <circle
                    key={radius}
                    cx={centerX}
                    cy={centerY}
                    r={radius}
                    fill="none"
                    stroke="#303B55"
                    strokeWidth="1.2"
                    strokeDasharray="4 7"
                />
            ))}

            {/* Network connections */}
            {nodes.map((node, index) => (
                <g key={node.label}>
                    <line
                        x1={centerX}
                        y1={centerY}
                        x2={node.x}
                        y2={node.y}
                        stroke="#505C87"
                        strokeWidth="1.4"
                        strokeDasharray="5 6"
                    />

                    {/* Animated connection point */}
                    <circle
                        r="3.5"
                        fill="#C7D2FE"
                        opacity="0.9"
                        className="motion-reduce:hidden"
                    >
                        <animateMotion
                            dur={`${3.5 + index * 0.6}s`}
                            repeatCount="indefinite"
                            path={`M${node.x},${node.y} L${centerX},${centerY}`}
                        />
                    </circle>
                </g>
            ))}

            {/* Outer knowledge nodes */}
            {nodes.map((node) => {
                const Icon = node.icon;

                return (
                    <g key={node.label}>
                        {/* Node circle */}
                        <circle
                            cx={node.x}
                            cy={node.y}
                            r="30"
                            fill="#111827"
                            stroke="#465473"
                            strokeWidth="1.3"
                        />

                        {/* Node icon */}
                        <g
                            transform={`translate(${node.x - 13}, ${node.y - 13})`}
                        >
                            <Icon
                                size={26}
                                color="#C7D2FE"
                                strokeWidth={1.7}
                            />
                        </g>

                        {/* Larger, readable label */}
                        <text
                            x={node.x}
                            y={node.y + 50}
                            fill="#CBD5E1"
                            fontSize="16"
                            fontWeight="500"
                            textAnchor="middle"
                        >
                            {node.label}
                        </text>
                    </g>
                );
            })}

            {/* Central brain outer glow */}
            <circle
                cx={centerX}
                cy={centerY}
                r="58"
                fill="#6366F1"
                opacity="0.07"
            />

            {/* Central brain circle */}
            <circle
                cx={centerX}
                cy={centerY}
                r="46"
                fill="#1B2440"
                stroke="#818CF8"
                strokeWidth="1.5"
            />

            {/* Central brain icon */}
            <g
                transform={`translate(${centerX - 23}, ${centerY - 23})`}
            >
                <Brain
                    size={46}
                    color="#C7D2FE"
                    strokeWidth={1.5}
                />
            </g>
        </svg>
    );
};

// ==========================================
// LOGIN PAGE
// ==========================================

function Login() {
    const navigate = useNavigate();
    const { setUser, beginLogin } = useAuth();

    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // Handle input changes
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        if (error) {
            setError("");
        }
    };

    // Handle login
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (loading) return;

        setError("");

        try {
            setLoading(true);

            beginLogin();

            await waitForPendingRefresh();

            const response = await api.post(
                "/auth/login",
                {
                    email: formData.email.trim().toLowerCase(),
                    password: formData.password,
                },
                {
                    timeout: 75000
                }
            );

            if (!response.data?.user?.id) {
                setError(
                    "Could not confirm your login. Please reload the page."
                );
                return;
            }

            setUser(response.data.user);

            navigate("/dashboard", { replace: true });

        } catch (error) {
            if (
                ["ECONNABORTED", "ETIMEDOUT"].includes(error.code)
            ) {
                setError(
                    "Sign-in took too long. Reload to check your session."
                );
                return;
            }

            setError(
                error.response?.data?.message ||
                "Login failed. Please try again."
            );

        } finally {
            setLoading(false);
        }
    };

    const inputClass = `
        h-12 w-full
        rounded-lg
        border border-slate-700/70
        bg-[#141B28]
        pl-11 pr-4
        text-sm text-slate-100
        outline-none
        placeholder:text-slate-600
        transition-colors duration-200
        hover:border-slate-600
        focus:border-indigo-400
        focus:ring-2 focus:ring-indigo-500/10
        disabled:opacity-50
    `;

    return (
        <div
            className="
                fixed inset-0
                flex h-[100dvh] w-full
                items-center justify-center
                overflow-hidden
                bg-[#060910]
                p-3 sm:p-6 lg:p-8 xl:p-10
                text-slate-100
            "
        >
            {/* ==========================================
                MAIN AUTHENTICATION CONTAINER
            ========================================== */}

            <div
                className="
                    relative flex
                    h-full max-h-[780px]
                    w-full max-w-[1200px]
                    min-h-0
                    overflow-hidden
                    rounded-2xl
                    border border-slate-800
                    bg-[#0D121C]
                    shadow-2xl shadow-black/20
                "
            >
                {/* ==========================================
                    LEFT PANEL
                ========================================== */}

                <aside
                    className="
                        relative hidden
                        h-full w-[48%]
                        shrink-0 flex-col
                        overflow-hidden
                        border-r border-white/[0.06]
                        bg-[#090E17]
                        px-4 py-5
                        lg:flex
                        xl:px-5
                        [@media(max-height:650px)]:py-3
                    "
                >
                    {/* Branding */}
                    <header
                        className="
                            relative z-10
                            flex h-8 shrink-0
                            items-center gap-2.5
                            px-3
                        "
                    >
                        <Brain
                            size={28}
                            strokeWidth={1.7}
                            className="text-indigo-400"
                        />

                        <span className="text-2xl font-semibold tracking-[-0.05em]">
                            recall_it
                            <span className="text-indigo-400">
                                .
                            </span>
                        </span>
                    </header>

                    {/* ==========================================
                        CENTERED PRODUCT CONTENT
                    ========================================== */}

                    <div
                        className="
                            relative z-10
                            flex min-h-0 flex-1
                            flex-col
                            items-center justify-center
                            py-2
                        "
                    >
                        <div
                            className="
                                flex min-h-0
                                w-full max-w-[540px]
                                flex-col items-center
                                gap-3 text-center
                                [@media(max-height:700px)]:gap-2
                            "
                        >
                            {/* Product heading */}
                            <div className="w-full shrink-0 px-3">
                                <h2
                                    className="
                                        text-[clamp(28px,5.2vh,48px)]
                                        font-semibold
                                        leading-[1.15]
                                        tracking-[-0.045em]
                                        text-slate-100
                                    "
                                >
                                    Learn anything.

                                    <span className="block text-indigo-400">
                                        Forget less.
                                    </span>
                                </h2>

                                <p
                                    className="
                                        mx-auto mt-3
                                        max-w-[340px]
                                        text-sm leading-6
                                        text-slate-400
                                    "
                                >
                                    Your notes, documents and videos.
                                    <br />
                                    Connected in one place.
                                </p>
                            </div>

                            {/* ==========================================
                                LARGER KNOWLEDGE NETWORK
                            ========================================== */}

                            <div
                                className="
                                    flex min-h-0
                                    h-[clamp(160px,48dvh,400px)]
                                    w-full max-w-[540px]
                                    shrink
                                    items-center justify-center
                                    [@media(max-height:480px)]:hidden
                                "
                            >
                                <KnowledgeNetwork />
                            </div>

                            {/* Product capabilities */}
                            <div
                                className="
                                    flex shrink-0 flex-wrap
                                    items-center justify-center
                                    gap-3
                                    text-xs font-medium
                                    text-slate-400
                                    [@media(max-height:560px)]:hidden
                                "
                            >
                                <span>Capture</span>

                                <span className="h-1 w-1 rounded-full bg-slate-600" />

                                <span>Recall</span>

                                <span className="h-1 w-1 rounded-full bg-slate-600" />

                                <span>Connect</span>
                            </div>
                        </div>
                    </div>

                    {/* Balance the branding space */}
                    <div
                        aria-hidden="true"
                        className="h-8 shrink-0"
                    />
                </aside>

                {/* ==========================================
                    RIGHT PANEL
                ========================================== */}

                <main
                    className="
                        relative
                        flex h-full min-h-0 min-w-0
                        flex-1 flex-col
                        overflow-y-auto
                        bg-[#0D121C]
                        px-6 py-6
                        sm:px-10
                        lg:px-12
                        xl:px-16
                        [@media(max-height:650px)]:py-4
                    "
                >
                    {/* Mobile branding */}
                    <header className="flex shrink-0 items-center gap-2.5 lg:hidden">
                        <Brain
                            size={27}
                            strokeWidth={1.7}
                            className="text-indigo-400"
                        />

                        <span className="text-xl font-semibold tracking-tight">
                            recall_it
                            <span className="text-indigo-400">
                                .
                            </span>
                        </span>
                    </header>

                    {/* ==========================================
                        CENTERED LOGIN FORM
                    ========================================== */}

                    <div
                        className="
                            mx-auto my-auto
                            w-full max-w-[380px]
                            shrink-0 py-5
                            lg:py-3
                            [@media(max-height:650px)]:py-2
                        "
                    >
                        {/* Form heading */}
                        <div className="mb-8">
                            <h1
                                className="
                                    text-[32px]
                                    font-semibold
                                    tracking-[-0.04em]
                                    text-slate-100
                                "
                            >
                                Welcome back.
                            </h1>

                            <p className="mt-2 text-sm leading-6 text-slate-400">
                                Sign in to your knowledge workspace.
                            </p>
                        </div>

                        {/* Login form */}
                        <form
                            onSubmit={handleSubmit}
                            className="space-y-5"
                        >
                            {/* Email field */}
                            <div>
                                <label
                                    htmlFor="email"
                                    className="mb-2 block text-sm font-medium text-slate-300"
                                >
                                    Email address
                                </label>

                                <div className="relative">
                                    <Mail
                                        size={18}
                                        strokeWidth={1.7}
                                        className="
                                            pointer-events-none
                                            absolute left-4 top-1/2
                                            -translate-y-1/2
                                            text-slate-500
                                        "
                                    />

                                    <input
                                        id="email"
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder="you@example.com"
                                        autoComplete="email"
                                        disabled={loading}
                                        required
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            {/* Password field */}
                            <div>
                                <label
                                    htmlFor="password"
                                    className="mb-2 block text-sm font-medium text-slate-300"
                                >
                                    Password
                                </label>

                                <div className="relative">
                                    <Lock
                                        size={18}
                                        strokeWidth={1.7}
                                        className="
                                            pointer-events-none
                                            absolute left-4 top-1/2
                                            -translate-y-1/2
                                            text-slate-500
                                        "
                                    />

                                    <input
                                        id="password"
                                        type={
                                            showPassword
                                                ? "text"
                                                : "password"
                                        }
                                        name="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        placeholder="Enter your password"
                                        autoComplete="current-password"
                                        disabled={loading}
                                        required
                                        className={`${inputClass} !pr-12`}
                                    />

                                    {/* Password visibility */}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowPassword(
                                                (prev) => !prev
                                            )
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                        className="
                                            absolute right-2 top-1/2
                                            flex h-9 w-9
                                            -translate-y-1/2
                                            items-center justify-center
                                            rounded-md
                                            text-slate-500
                                            transition-colors
                                            hover:bg-white/5
                                            hover:text-slate-200
                                            focus-visible:outline
                                            focus-visible:outline-indigo-400
                                        "
                                    >
                                        {showPassword ? (
                                            <EyeOff size={17} />
                                        ) : (
                                            <Eye size={17} />
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Error message */}
                            {error && (
                                <div
                                    role="alert"
                                    className="
                                        flex items-start gap-2.5
                                        rounded-lg
                                        border border-red-500/15
                                        bg-red-500/[0.06]
                                        px-3 py-2.5
                                    "
                                >
                                    <AlertCircle
                                        size={16}
                                        className="mt-0.5 shrink-0 text-red-400"
                                    />

                                    <p className="text-xs leading-5 text-red-300">
                                        {error}
                                    </p>
                                </div>
                            )}

                            {/* Submit button */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="
                                    group flex h-12 w-full
                                    items-center justify-center
                                    gap-2.5
                                    rounded-lg
                                    bg-indigo-600
                                    text-sm font-semibold
                                    text-white
                                    transition-all duration-200
                                    hover:bg-indigo-500
                                    active:scale-[0.99]
                                    focus-visible:outline
                                    focus-visible:outline-2
                                    focus-visible:outline-offset-4
                                    focus-visible:outline-indigo-400
                                    disabled:cursor-not-allowed
                                    disabled:opacity-60
                                "
                            >
                                {loading ? (
                                    <>
                                        <Loader2
                                            size={18}
                                            className="animate-spin"
                                        />

                                        Signing in...
                                    </>
                                ) : (
                                    <>
                                        Sign in

                                        <ArrowRight
                                            size={18}
                                            strokeWidth={1.8}
                                            className="
                                                transition-transform
                                                group-hover:translate-x-1
                                            "
                                        />
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Registration link */}
                        <div className="mt-7 text-center">
                            <p className="text-sm text-slate-500">
                                New to Recall_it?{" "}

                                <Link
                                    to="/register"
                                    className="
                                        font-medium
                                        text-indigo-300
                                        transition-colors
                                        hover:text-indigo-100
                                        hover:underline
                                    "
                                >
                                    Create an account
                                </Link>
                            </p>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}

export default Login;
