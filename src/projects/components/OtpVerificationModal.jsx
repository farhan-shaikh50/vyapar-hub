import { useEffect, useState } from "react";
import { FaLock, FaRedo, FaShieldAlt, FaTimes } from "react-icons/fa";
import { api } from "../../api";

export const OtpVerificationModal = ({
    isOpen,
    phone,
    purpose = "order",
    title = "Verify Mobile Number",
    subtitle = "Please enter the 6-digit verification code to confirm.",
    submitButtonLabel = "Verify & Confirm Order",
    initialDevOtp = "",
    onVerified,
    onClose,
}) => {
    const [otp, setOtp] = useState("");
    const [devOtp, setDevOtp] = useState(initialDevOtp);
    const [countdown, setCountdown] = useState(60);
    const [error, setError] = useState("");
    const [isVerifying, setIsVerifying] = useState(false);
    const [isResending, setIsResending] = useState(false);

    useEffect(() => {
        if (!isOpen) {
            setOtp("");
            setError("");
            setIsVerifying(false);
            return;
        }

        if (initialDevOtp) {
            setDevOtp(initialDevOtp);
        }
    }, [isOpen, initialDevOtp]);

    // Countdown interval
    useEffect(() => {
        if (!isOpen || countdown <= 0) return;
        const timer = setInterval(() => {
            setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [isOpen, countdown]);

    if (!isOpen) return null;

    const cleanPhone = String(phone || "").replace(/\D/g, "");
    const maskedPhone = cleanPhone.length === 10
        ? `+91 ******${cleanPhone.slice(-4)}`
        : cleanPhone;

    const handleResend = async () => {
        if (countdown > 0 || isResending || !cleanPhone) return;
        setIsResending(true);
        setError("");
        try {
            const res = await api.sendOtp(cleanPhone, purpose);
            if (res.dev_otp) {
                setDevOtp(res.dev_otp);
            }
            setCountdown(60);
        } catch (err) {
            setError(err.message || "Failed to resend OTP. Please try again.");
        } finally {
            setIsResending(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const cleanOtp = otp.replace(/\D/g, "");
        if (cleanOtp.length !== 6) {
            setError("Please enter a valid 6-digit OTP code.");
            return;
        }

        setIsVerifying(true);
        setError("");
        try {
            if (onVerified) {
                await onVerified(cleanOtp);
            }
        } catch (err) {
            setError(err.message || "Invalid OTP code or verification failed.");
        } finally {
            setIsVerifying(false);
        }
    };

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                backgroundColor: "rgba(15, 23, 42, 0.65)",
                backdropFilter: "blur(6px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
                padding: "16px",
            }}
            onClick={onClose}
        >
            <div
                style={{
                    backgroundColor: "#ffffff",
                    borderRadius: "18px",
                    boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                    width: "100%",
                    maxWidth: "460px",
                    padding: "28px 24px",
                    position: "relative",
                    border: "1px solid #e2e8f0",
                    animation: "fadeIn 0.2s ease-out",
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close Button */}
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    style={{
                        position: "absolute",
                        top: "16px",
                        right: "16px",
                        background: "#f1f5f9",
                        border: "none",
                        borderRadius: "50%",
                        width: "32px",
                        height: "32px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        color: "#64748b",
                        fontSize: "14px",
                        transition: "all 0.2s",
                    }}
                >
                    <FaTimes />
                </button>

                {/* Header */}
                <div style={{ textAlign: "center", marginBottom: "20px" }}>
                    <div
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            background: "#ecfdf5",
                            color: "#059669",
                            padding: "6px 14px",
                            borderRadius: "9999px",
                            fontWeight: 700,
                            fontSize: "12px",
                            letterSpacing: "0.5px",
                            textTransform: "uppercase",
                            marginBottom: "10px",
                        }}
                    >
                        <FaShieldAlt /> Anti-Fake Verification
                    </div>
                    <h3 style={{ fontSize: "1.35rem", margin: "4px 0 8px", color: "#0f172a", fontWeight: 700 }}>
                        {title}
                    </h3>
                    <p style={{ color: "#64748b", fontSize: "14px", margin: 0, lineHeight: 1.5 }}>
                        {subtitle} Code sent to <strong>{maskedPhone}</strong>
                    </p>
                </div>

                {/* Error Banner */}
                {error && (
                    <div
                        style={{
                            background: "#fef2f2",
                            border: "1px solid #fecaca",
                            color: "#b91c1c",
                            padding: "10px 14px",
                            borderRadius: "10px",
                            fontSize: "13px",
                            marginBottom: "16px",
                            textAlign: "center",
                            fontWeight: 500,
                        }}
                    >
                        {error}
                    </div>
                )}

                {/* Local Dev Mode Banner */}
                {devOtp && (
                    <div
                        style={{
                            background: "#f0fdf4",
                            border: "1.5px dashed #22c55e",
                            borderRadius: "12px",
                            padding: "12px 14px",
                            marginBottom: "18px",
                        }}
                    >
                        <div
                            style={{
                                fontSize: "11px",
                                fontWeight: 700,
                                color: "#166534",
                                textTransform: "uppercase",
                                letterSpacing: "0.5px",
                                marginBottom: "4px",
                            }}
                        >
                            🛠️ Local Dev Mode (No Gateway Needed)
                        </div>
                        <div style={{ fontSize: "12px", color: "#15803d", marginBottom: "8px" }}>
                            Real SMS gateway is optional. Terminal code generated:
                        </div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <span
                                style={{
                                    fontSize: "18px",
                                    fontWeight: 800,
                                    letterSpacing: "4px",
                                    color: "#166534",
                                    background: "#dcfce7",
                                    padding: "3px 10px",
                                    borderRadius: "8px",
                                    fontFamily: "monospace",
                                }}
                            >
                                {devOtp}
                            </span>
                            <button
                                type="button"
                                onClick={() => setOtp(devOtp)}
                                style={{
                                    background: "#16a34a",
                                    color: "#ffffff",
                                    border: "none",
                                    padding: "6px 14px",
                                    borderRadius: "8px",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                }}
                            >
                                Auto-fill OTP
                            </button>
                        </div>
                    </div>
                )}

                {/* OTP Input Form */}
                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: "16px" }}>
                        <label
                            style={{
                                display: "block",
                                fontSize: "13px",
                                fontWeight: 600,
                                color: "#334155",
                                marginBottom: "6px",
                                textAlign: "center",
                            }}
                        >
                            Enter 6-Digit OTP Code
                        </label>
                        <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                            placeholder="• • • • • •"
                            autoFocus
                            style={{
                                width: "100%",
                                fontSize: "28px",
                                fontWeight: 800,
                                letterSpacing: "12px",
                                textAlign: "center",
                                padding: "12px",
                                borderRadius: "12px",
                                border: "2px solid #cbd5e1",
                                background: "#f8fafc",
                                outline: "none",
                                boxSizing: "border-box",
                                color: "#0f172a",
                                fontFamily: "monospace",
                                transition: "border-color 0.2s",
                            }}
                            onFocus={(e) => (e.target.style.borderColor = "#2563eb")}
                            onBlur={(e) => (e.target.style.borderColor = "#cbd5e1")}
                        />
                    </div>

                    {/* Resend Row */}
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: "13px",
                            color: "#64748b",
                            marginBottom: "20px",
                        }}
                    >
                        <span>Didn't receive SMS?</span>
                        {countdown > 0 ? (
                            <span style={{ fontWeight: 600, color: "#475569" }}>
                                Resend in {countdown}s
                            </span>
                        ) : (
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={isResending}
                                style={{
                                    background: "none",
                                    border: "none",
                                    color: "#2563eb",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    padding: 0,
                                }}
                            >
                                <FaRedo style={{ fontSize: "11px" }} /> Resend OTP
                            </button>
                        )}
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", gap: "10px" }}>
                        <button
                            type="submit"
                            disabled={isVerifying || otp.length !== 6}
                            style={{
                                flex: 2,
                                background: isVerifying || otp.length !== 6 ? "#94a3b8" : "#2563eb",
                                color: "#ffffff",
                                border: "none",
                                padding: "12px 18px",
                                borderRadius: "12px",
                                fontWeight: 700,
                                fontSize: "14px",
                                cursor: isVerifying || otp.length !== 6 ? "not-allowed" : "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "8px",
                                transition: "background 0.2s",
                            }}
                        >
                            <FaLock />
                            {isVerifying ? "Verifying..." : submitButtonLabel}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{
                                flex: 1,
                                background: "#f1f5f9",
                                color: "#475569",
                                border: "none",
                                padding: "12px",
                                borderRadius: "12px",
                                fontWeight: 600,
                                fontSize: "14px",
                                cursor: "pointer",
                            }}
                        >
                            Cancel
                        </button>
                    </div>

                    <div style={{ marginTop: "14px", textAlign: "center", fontSize: "11px", color: "#94a3b8" }}>
                        🔒 Protected against spam & fake submissions
                    </div>
                </form>
            </div>
        </div>
    );
};
