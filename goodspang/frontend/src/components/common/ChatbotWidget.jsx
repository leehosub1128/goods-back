import { useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Loader2, MessageCircle, Send, X } from 'lucide-react';
import { askChatbot } from '../../api/chatbotApi';
import './ChatbotWidget.css';

const WELCOME_MESSAGE = {
    id: 'welcome',
    role: 'bot',
    text: '무엇을 도와드릴까요? 굿즈 찾기, 디자인 만들기, 주문 확인 등 궁금한 점을 물어보세요.',
    actions: [
        { label: '이용 가이드', path: '/guide' },
        { label: '굿즈샵', path: '/goods' },
    ],
};

const QUICK_QUESTIONS = [
    'AI 디자인 만들기',
    '저장한 디자인',
    '주문 내역',
];

const createMessageId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ChatbotWidget = ({ navbarRef }) => {
    const navigate = useNavigate();
    const panelRef = useRef(null);
    const messagesRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState([WELCOME_MESSAGE]);
    const [isLoading, setIsLoading] = useState(false);

    useLayoutEffect(() => {
        const panel = panelRef.current;
        const navbar = navbarRef.current;
        if (!panel || !navbar) return;

        const updateNavbarHeight = () => {
            panel.style.setProperty('--chatbot-navbar-height', `${navbar.offsetHeight}px`);
        };
        updateNavbarHeight();
        const observer = new ResizeObserver(updateNavbarHeight);
        observer.observe(navbar, { box: 'border-box' });
        return () => observer.disconnect();
    }, [isOpen, navbarRef]);

    useLayoutEffect(() => {
        const messageList = messagesRef.current;
        if (messageList) messageList.scrollTop = messageList.scrollHeight;
    }, [isOpen, isLoading, messages]);

    const sendMessage = async (text) => {
        const trimmedText = text.trim();
        if (!trimmedText || isLoading) {
            return;
        }

        const userMessage = {
            id: createMessageId(),
            role: 'user',
            text: trimmedText,
        };

        setMessages((prev) => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const result = await askChatbot(trimmedText);
            const data = result?.data;
            setMessages((prev) => [
                ...prev,
                {
                    id: createMessageId(),
                    role: 'bot',
                    text: data?.message || '답변을 만들지 못했습니다. 조금 더 구체적으로 질문해 주세요.',
                    actions: data?.actions || [],
                },
            ]);
        } catch (error) {
            setMessages((prev) => [
                ...prev,
                {
                    id: createMessageId(),
                    role: 'bot',
                    text: error?.customMessage || '챗봇 서버와 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
                    actions: [],
                },
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        void sendMessage(input);
    };

    const handleActionClick = (path) => {
        setIsOpen(false);
        navigate(path);
    };

    return (
        <div className={`chatbot-widget${isOpen ? ' open' : ''}`}>
            {isOpen && (
                <section ref={panelRef} className="chatbot-panel" aria-label="GoodsPang 안내 챗봇">
                    <header className="chatbot-header">
                        <div className="chatbot-title">
                            <span className="chatbot-avatar">
                                <Bot size={20} />
                            </span>
                            <div>
                                <strong>GoodsPang 길잡이</strong>
                                <p>사이트 이용 위치를 안내해드려요.</p>
                            </div>
                        </div>
                        <button type="button" onClick={() => setIsOpen(false)} aria-label="챗봇 닫기">
                            <X size={20} />
                        </button>
                    </header>

                    <div ref={messagesRef} className="chatbot-messages" role="log" aria-label="대화 내용">
                        {messages.map((message) => (
                            <article key={message.id} className={`chatbot-message ${message.role}`}>
                                <p>{message.text}</p>
                                {message.actions?.length > 0 && (
                                    <div className="chatbot-actions">
                                        {message.actions.map((action) => (
                                            <button
                                                key={`${message.id}-${action.path}`}
                                                type="button"
                                                onClick={() => handleActionClick(action.path)}
                                            >
                                                {action.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </article>
                        ))}
                        {isLoading && (
                            <article className="chatbot-message bot loading">
                                <Loader2 size={17} className="spin-icon" />
                                답변을 찾고 있어요.
                            </article>
                        )}
                    </div>

                    <div className="chatbot-quick">
                        {QUICK_QUESTIONS.map((question) => (
                            <button key={question} type="button" onClick={() => sendMessage(question)}>
                                {question}
                            </button>
                        ))}
                    </div>

                    <form className="chatbot-input-row" onSubmit={handleSubmit}>
                        <input
                            aria-label="챗봇 질문"
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            placeholder="질문을 입력하세요"
                            maxLength={500}
                        />
                        <button type="submit" disabled={isLoading || !input.trim()} aria-label="질문 보내기">
                            <Send size={18} />
                        </button>
                    </form>
                </section>
            )}

            <button
                type="button"
                className="chatbot-fab"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-label="챗봇 열기"
            >
                {isOpen ? <X size={24} /> : <MessageCircle size={25} />}
            </button>
        </div>
    );
};

export default ChatbotWidget;
