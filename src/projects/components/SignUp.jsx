import { useState, useEffect } from "react";
import { api } from "../../api";
import { FaShieldAlt, FaKey, FaArrowLeft, FaCheckCircle, FaRedo } from "react-icons/fa";

export const SignUp = ({ onClose, onBackToLogin, onSignUpSuccess }) => {
    const [step, setStep] = useState("details"); // 'details' | 'otp'
    const [error, setError] = useState("");
    const [infoMsg, setInfoMsg] = useState("");
    const [inputCustomerName, setInputCustomerName] = useState("");
    const [inputPhoneNumber, setInputPhoneNumber] = useState("");
    const [inputCreatePassword, setInputCreatePassword] = useState("");
    const [inputReEnterPassword, setInputReEnterPassword] = useState("");
    const [otpInput, setOtpInput] = useState("");
    const [devOtp, setDevOtp] = useState("");
    const [resendTimer, setResendTimer] = useState(0);
    const [isLoading, setIsLoading] = useState(false);

    // Timer countdown for resending OTP
    useEffect(() => {
        let interval = null;
        if (resendTimer > 0) {
            interval = setInterval(() => {
                setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
            }, 1000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [resendTimer]);

    const handleSendOtp = async (e) => {
        if (e) e.preventDefault();

        if (inputCustomerName.trim().length < 2) {
            setError("Please enter customer name");
            return;
        }

        const phoneDigits = inputPhoneNumber.replace(/\D/g, "");
        if (phoneDigits.length !== 10) {
            setError("Please enter a valid 10-digit mobile number");
            return;
        }

        if (!inputCreatePassword || inputCreatePassword.length < 6) {
            setError("Password must be at least 6 characters");
            return;
        }

        if (inputCreatePassword !== inputReEnterPassword) {
            setError("Passwords do not match");
            return;
        }

        setError("");
        setIsLoading(true);

        try {
            const res = await api.sendOtp(phoneDigits, "register");
            setStep("otp");
            setResendTimer(60);
            setInfoMsg(res.message || "OTP code sent successfully");
            if (res.dev_otp) {
                setDevOtp(res.dev_otp);
            }
        } catch (err) {
            setError(err.message || "Failed to send OTP. Please check backend server.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendOtp = async () => {
        if (resendTimer > 0) return;
        const phoneDigits = inputPhoneNumber.replace(/\D/g, "");
        setError("");
        setIsLoading(true);

        try {
            const res = await api.sendOtp(phoneDigits, "register");
            setResendTimer(60);
            setInfoMsg("A fresh OTP code has been sent!");
            if (res.dev_otp) {
                setDevOtp(res.dev_otp);
            }
        } catch (err) {
            setError(err.message || "Failed to resend OTP.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyAndRegister = async (e) => {
        e.preventDefault();

        const cleanOtp = otpInput.replace(/\D/g, "");
        if (cleanOtp.length !== 6) {
            setError("Please enter a valid 6-digit OTP code");
            return;
        }

        const phoneDigits = inputPhoneNumber.replace(/\D/g, "");
        setError("");
        setIsLoading(true);

        try {
            const res = await api.register({
                name: inputCustomerName.trim(),
                phone: phoneDigits,
                password: inputCreatePassword,
                otp: cleanOtp,
            });

            onSignUpSuccess(res.user);
        } catch (err) {
            setError(err.message || "Invalid OTP code or verification failed.");
        } finally {
            setIsLoading(false);
        }
    };

    const phoneDigits = inputPhoneNumber.replace(/\D/g, "");

    return (
        <section className="loginpage" onClick={onClose}>
            <div className="login-modal-content" onClick={(e) => e.stopPropagation()}>
                <button className="close-btn" onClick={onClose}>✕</button>
                <div className="signContainer">
                    <div className="sign1stRow">
                        <div className="signWebName">
                            <h2 className="web-name item">
                                <span className="vyapar">Vyapar</span>
                                <span className="hub">Hub</span>
                            </h2>
                        </div>
                        <div className="signPara">
                            <h4>{step === "details" ? "Welcome" : "Verify Mobile"}</h4>
                            <p>
                                {step === "details"
                                    ? "Sign Up for a seamless verified experience"
                                    : "Enter the OTP code sent to your phone"}
                            </p>
                        </div>
                    </div>

                    {error && <p className="errorMsg">{error}</p>}
                    {infoMsg && step === "otp" && !error && (
                        <p style={{ color: "#0284c7", background: "#f0f9ff", padding: "10px", borderRadius: "5px", fontSize: "13px", textAlign: "center" }}>
                            {infoMsg}
                        </p>
                    )}

                    {step === "details" ? (
                        <form onSubmit={handleSendOtp}>
                            <div className="number-validation">
                                <div>
                                    <input
                                        type="text"
                                        value={inputCustomerName}
                                        onChange={(e) => setInputCustomerName(e.target.value)}
                                        className="passInput"
                                        placeholder="Customer Full Name"
                                        required
                                    />
                                </div>

                                <div className="inpt-number">
                                    <input
                                        type="text"
                                        className="preNum"
                                        value="+91"
                                        size="2"
                                        readOnly
                                    />
                                    <input
                                        type="tel"
                                        maxLength={10}
                                        value={inputPhoneNumber}
                                        onChange={(e) => setInputPhoneNumber(e.target.value.replace(/\D/g, ""))}
                                        className="postNum"
                                        placeholder="10-digit mobile number"
                                        required
                                    />
                                </div>

                                <div>
                                    <input
                                        type="password"
                                        value={inputCreatePassword}
                                        onChange={(e) => setInputCreatePassword(e.target.value)}
                                        placeholder="Create Password (min 6 characters)"
                                        className="passInput"
                                        required
                                    />
                                </div>

                                <div>
                                    <input
                                        type="password"
                                        value={inputReEnterPassword}
                                        onChange={(e) => setInputReEnterPassword(e.target.value)}
                                        placeholder="Re-Enter Password"
                                        className="passReInput"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="termsConditions">
                                <p className="termsPara">
                                    <input type="checkbox" required defaultChecked /> I Agree to terms and conditions
                                </p>
                                <a href="#" className="termsLink">T&C's Privacy Policy</a>
                            </div>

                            <div className="SignUpFinal">
                                <button className="finalSignUpButton" type="submit" disabled={isLoading}>
                                    {isLoading ? "Sending OTP..." : "Get OTP & Verify"}
                                </button>
                                <button className="backLoginButton" type="button" onClick={onBackToLogin}>
                                    Back to Login
                                </button>
                            </div>
                        </form>
                    ) : (
                        <form onSubmit={handleVerifyAndRegister}>
                            <div style={{ textAlign: "center", paddingTop: "15px" }}>
                                <div className="otp-header-badge">
                                    <FaShieldAlt /> Mobile Verification
                                </div>

                                <div className="otp-subtext">
                                    We sent a 6-digit OTP verification code to:
                                </div>

                                <div className="otp-phone-display">
                                    <span>+91 {phoneDigits}</span>
                                    <button
                                        type="button"
                                        className="otp-edit-phone-btn"
                                        onClick={() => {
                                            setStep("details");
                                            setError("");
                                        }}
                                    >
                                        Edit Number
                                    </button>
                                </div>

                                {/* Dev Mode Banner (Host kiye bina testing ke liye) */}
                                {devOtp && (
                                    <div className="dev-otp-box">
                                        <div className="dev-otp-title">
                                            <span>🛠️ Local Dev Mode (Host kiye bina)</span>
                                        </div>
                                        <div className="dev-otp-desc">
                                            OTP aapke Python terminal me bhi print ho chuka he!
                                        </div>
                                        <div className="dev-otp-action-row">
                                            <span className="dev-otp-highlight">{devOtp}</span>
                                            <button
                                                type="button"
                                                className="dev-otp-autofill-btn"
                                                onClick={() => setOtpInput(devOtp)}
                                            >
                                                Auto-fill OTP
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div style={{ margin: "20px 0 10px" }}>
                                    <input
                                        type="text"
                                        maxLength={6}
                                        value={otpInput}
                                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                                        className="otp-input-field"
                                        placeholder="• • • • • •"
                                        autoFocus
                                    />
                                </div>

                                <div className="otp-resend-row">
                                    <span>Didn't receive code?</span>
                                    {resendTimer > 0 ? (
                                        <span>Resend in {resendTimer}s</span>
                                    ) : (
                                        <button
                                            type="button"
                                            className="otp-resend-link"
                                            onClick={handleResendOtp}
                                            disabled={isLoading}
                                        >
                                            Resend OTP
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="SignUpFinal">
                                <button className="finalSignUpButton" type="submit" disabled={isLoading}>
                                    {isLoading ? "Verifying..." : "Verify & Create Account"}
                                </button>
                                <button
                                    className="backLoginButton"
                                    type="button"
                                    onClick={() => {
                                        setStep("details");
                                        setError("");
                                    }}
                                >
                                    <FaArrowLeft style={{ marginRight: "6px" }} /> Back to Edit Details
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </section>
    );
};
