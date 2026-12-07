import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import AlertModal from '../components/common/AlertModal.jsx';
import { ModalContext } from './modalContext.js';

const normalizeMessage = (value) => {
    if (typeof value === 'string') {
        return value;
    }

    if (value == null) {
        return '';
    }

    return String(value);
};

export const ModalProvider = ({ children }) => {
    const queueRef = useRef([]);
    const [activeAlert, setActiveAlert] = useState(null);

    const showNextAlert = useCallback(() => {
        const nextAlert = queueRef.current.shift() || null;
        setActiveAlert(nextAlert);
    }, []);

    const alert = useCallback((message, options = {}) => {
        const nextItem = {
            title: options.title || '알림',
            message: normalizeMessage(message),
        };

        return new Promise((resolve) => {
            queueRef.current.push({ ...nextItem, resolve });

            setActiveAlert((current) => {
                if (current) {
                    return current;
                }

                return queueRef.current.shift() || null;
            });
        });
    }, []);

    const closeAlert = useCallback(() => {
        if (activeAlert?.resolve) {
            activeAlert.resolve();
        }

        showNextAlert();
    }, [activeAlert, showNextAlert]);

    useEffect(() => {
        const originalAlert = window.alert;

        window.alert = (message) => {
            void alert(message);
        };

        return () => {
            window.alert = originalAlert;
        };
    }, [alert]);

    const value = useMemo(
        () => ({
            alert,
        }),
        [alert]
    );

    return (
        <ModalContext.Provider value={value}>
            {children}
            <AlertModal
                open={Boolean(activeAlert)}
                title={activeAlert?.title}
                message={activeAlert?.message}
                onClose={closeAlert}
            />
        </ModalContext.Provider>
    );
};
