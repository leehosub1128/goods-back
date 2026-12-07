import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { findId } from '../api/memberApi';
import './FindIdPage.css';

const FindIdPage = () => {
    const navigate = useNavigate();

    const [form, setForm] = useState({
        name: '',
        email: '',
        birthDate: '',
    });
    const [resultId, setResultId] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setResultId('');
        setError('');
        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (loading) return;
        setError('');
        setResultId('');

        if (!form.name.trim()) {
            setError('이름을 입력해주세요.');
            return;
        }

        if (!form.email.trim()) {
            setError('이메일을 입력해주세요.');
            return;
        }

        if (!form.birthDate) return setError('생년월일을 입력해주세요.');
        try {
            setLoading(true);
            const response = await findId({
                name: form.name.trim(),
                email: form.email.trim(),
                birthDate: form.birthDate,
            });
            setResultId(response.data.providerId);
        } catch (err) {
            setError(err?.customMessage || err?.response?.data?.message || '아이디 찾기에 실패했습니다.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card auth-card-wide">
                <div className="auth-header">
                    <span className="auth-label">FIND ID</span>
                    <h1>아이디 찾기</h1>
                    <p>가입한 이름, 이메일, 생년월일을 입력해주세요.</p>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                    <input
                        type="text"
                        name="name"
                        aria-label="이름"
                        disabled={loading}
                        placeholder="이름"
                        className="auth-input"
                        value={form.name}
                        onChange={handleChange}
                    />
                    <input
                        type="email"
                        name="email"
                        aria-label="이메일"
                        disabled={loading}
                        placeholder="이메일"
                        className="auth-input"
                        value={form.email}
                        onChange={handleChange}
                    />

                    <label htmlFor="find-id-birth-date">생년월일</label>
                    <input id="find-id-birth-date" type="date" name="birthDate" className="auth-input"
                        value={form.birthDate} onChange={handleChange} disabled={loading} />
                    {error && <p role="alert" style={{ color: 'red' }}>{error}</p>}
                    {resultId && <p>회원님의 아이디는 <strong>{resultId}</strong> 입니다.</p>}

                    <button type="submit" className="primary auth-button" disabled={loading}>
                        {loading ? '확인 중...' : '아이디 찾기'}
                    </button>

                    <button type="button" className="auth-button" onClick={() => navigate('/login')}>
                        로그인으로 돌아가기
                    </button>
                </form>
            </div>
        </div>
    );
};

export default FindIdPage;
