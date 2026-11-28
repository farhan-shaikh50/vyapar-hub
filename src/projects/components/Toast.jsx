import { useState, useEffect } from "react";
import { FaCheckCircle, FaExclamationCircle, FaInfoCircle, FaExclamationTriangle, FaTimes } from "react-icons/fa";
import "./Toast.css";

// Global listeners for standalone toast calls
let toastListeners = [];

export const toast = {
    success: (msg, duration = 3500) => emitToast(msg, "success", duration),
    error: (msg, duration = 4000) => emitToast(msg, "error", duration),
    info: (msg, duration = 3500) => emitToast(msg, "info", duration),
    warning: (msg, duration = 3500) => emitToast(msg, "warning", duration),
};

const emitToast = (message, type, duration) => {
    const id = Date.now() + Math.random().toString(36).substring(2, 9);
    toastListeners.forEach((listener) => listener({ id, message, type, duration }));
};

export const ToastContainer = () => {
    const [toasts, setToasts] = useState([]);

    useEffect(() => {
        const handler = (newToast) => {
            setToasts((prev) => [...prev, newToast]);

            if (newToast.duration > 0) {
                setTimeout(() => {
                    setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
                }, newToast.duration);
            }
        };

        toastListeners.push(handler);
        return () => {
            toastListeners = toastListeners.filter((l) => l !== handler);
        };
    }, []);

    const removeToast = (id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    };

    if (toasts.length === 0) return null;

    const getIcon = (type) => {
        switch (type) {
            case "success": return <FaCheckCircle className="toast-icon" />;
            case "error": return <FaExclamationCircle className="toast-icon" />;
            case "warning": return <FaExclamationTriangle className="toast-icon" />;
            default: return <FaInfoCircle className="toast-icon" />;
        }
    };

    return (
        <div className="toast-container" role="alert" aria-live="polite">
            {toasts.map((item) => (
                <div key={item.id} className={`toast-item toast-${item.type}`}>
                    {getIcon(item.type)}
                    <div className="toast-content">{item.message}</div>
                    <button className="toast-close" onClick={() => removeToast(item.id)} aria-label="Dismiss notification">
                        <FaTimes />
                    </button>
                </div>
            ))}
        </div>
    );
};
