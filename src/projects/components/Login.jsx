import { useState } from "react";
import { api } from "../../api";
import "./Login.css";

const normalizePhone = (phone) => String(phone || "").replace(/\D/g, "");

export const Login = ({
    onClose,
    onAdminLogin,
    onUserLogin,
    onShopOwnerLogin,
    inputPhoneNumber,
    handleOnChangeNumber,
    inputPassword,
    handleOnChangePassword,
    onOpenSignUp,
}) => {
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const loginPhone = normalizePhone(inputPhoneNumber);
        if (!loginPhone || !inputPassword) {
            setError("Please enter your mobile number and password.");
            return;
        }

        setIsLoading(true);
        setError("");

        try {
            // Call Python backend
            const res = await api.login({ phone: loginPhone, password: inputPassword });

            if (res.role === "admin") {
                onAdminLogin();
                onClose();
            } else if (res.role === "shopOwner") {
                onShopOwnerLogin(res.listing);
                onClose();
            } else if (res.role === "customer") {
                onUserLogin(res.user);
                onClose();
            }
        } catch (err) {
            if (err.message && err.message.includes("Cannot connect")) {
                setError("Cannot connect to Python backend. Please start 'python backend/app.py'");
            } else {
                setError(err.message || "Invalid mobile number or password");
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <section className="loginpage" onClick={onClose}>
            <div className="login-modal-content" onClick={(e) => e.stopPropagation()}>
                <button className="close-btn" onClick={onClose}>✕</button>
                <div className="loginContainer">
                    <div className="login1stRow">
                        <div className="loginWebName">
                            <h2 className="web-name item">
                                <span className="vyapar">Vyapar</span>
                                <span className="hub">Hub</span>
                            </h2>
                        </div>
                        <div className="loginPara">
                            <h4>Welcome</h4>
                            <p>Login for a seamless experience</p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="number-validation">
                            <div className="inpt-number">
                                <input
                                    type="text"
                                    className="preNum"
                                    value="+91"
                                    size="2"
                                    readOnly
                                />
                                <input
                                    type="text"
                                    value={inputPhoneNumber}
                                    onChange={(e) => handleOnChangeNumber(e.target.value)}
                                    className="postNum"
                                    placeholder="Mobile number"
                                />
                            </div>

                            <div>
                                <input
                                    type="password"
                                    value={inputPassword}
                                    onChange={(e) => handleOnChangePassword(e.target.value)}
                                    placeholder="Enter Your Password"
                                    className="passInput"
                                />
                            </div>
                        </div>

                        {error && <p className="errorMsg">{error}</p>}

                        <div className="termsConditions">
                            <p className="termsPara">
                                <input type="checkbox" defaultChecked />I Agree to terms and conditions
                            </p>
                            <a href="#" className="termsLink">T&C's Privacy Policy</a>
                        </div>

                        <div className="loginSignUpFinal">
                            <button className="loginFinalButton" type="submit" disabled={isLoading}>
                                {isLoading ? "Logging in..." : "Login"}
                            </button>
                            <p>Or</p>
                            <button className="signUpVyaparButton" type="button" onClick={onOpenSignUp}>
                                Sign Up
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </section>
    );
};
