import { useState } from "react";
import { api } from "../../api";

export const SignUp = ({ onClose, onBackToLogin, onSignUpSuccess }) => {
    const [error, setError] = useState("");
    const [inputCustomerName, setInputCustomerName] = useState("");
    const [inputPhoneNumber, setInputPhoneNumber] = useState("");
    const [inputCreatePassword, setInputCreatePassword] = useState("");
    const [inputReEnterPassword, setInputReEnterPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleRegister = async (e) => {
        e.preventDefault();

        if (inputCustomerName.trim().length < 2) {
            setError("Please enter your full name");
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
            const res = await api.register({
                name: inputCustomerName.trim(),
                phone: phoneDigits,
                password: inputCreatePassword,
            });
            onSignUpSuccess(res.user);
        } catch (err) {
            setError(err.message || "Registration failed. Please try again.");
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
                            <h4>Welcome</h4>
                            <p>Sign Up for a seamless experience</p>
                        </div>
                    </div>

                    {error && <p className="errorMsg">{error}</p>}

                    <form onSubmit={handleRegister}>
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
                                {isLoading ? "Creating Account..." : "Create Account"}
                            </button>
                            <button className="backLoginButton" type="button" onClick={onBackToLogin}>
                                Back to Login
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </section>
    );
};
