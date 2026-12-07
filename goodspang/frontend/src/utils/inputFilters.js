const HANGUL_RANGE = '\\uAC00-\\uD7A3\\u3131-\\u318E';

const removeControlChars = (value, { keepLineFeed = false } = {}) =>
    [...String(value ?? '')]
        .filter((char) => {
            const code = char.charCodeAt(0);
            return (keepLineFeed && code === 10) || (code >= 32 && code !== 127);
        })
        .join('');

const trimControlChars = (value) =>
    removeControlChars(value);

export const sanitizeTextValue = (value) =>
    removeControlChars(String(value ?? '').replace(/\r\n/g, '\n'), { keepLineFeed: true });

export const sanitizeProviderId = (value) =>
    trimControlChars(value)
        .replace(/[^A-Za-z0-9_.-]/g, '')
        .slice(0, 30);

export const sanitizeEmail = (value) =>
    trimControlChars(value)
        .replace(/\s+/g, '')
        .replace(/[^A-Za-z0-9@._+-]/g, '')
        .slice(0, 100);

export const sanitizePassword = (value) =>
    trimControlChars(value)
        .replace(/[^A-Za-z0-9!@#$%^&*()_\-+=[\]{};:,.?/\\|~]/g, '')
        .slice(0, 64);

export const sanitizeNickname = (value) =>
    trimControlChars(value)
        .replace(new RegExp(`[^A-Za-z0-9${HANGUL_RANGE}_.!@-]`, 'g'), '')
        .slice(0, 20);

export const sanitizePersonName = (value) =>
    trimControlChars(value)
        .replace(new RegExp(`[^A-Za-z${HANGUL_RANGE} .-]`, 'g'), '')
        .replace(/\s{2,}/g, ' ')
        .slice(0, 30);

export const sanitizePhone = (value) => {
    const digits = trimControlChars(value)
        .replace(/[^0-9]/g, '')
        .slice(0, 11);

    if (digits.length <= 3) {
        return digits;
    }

    if (digits.length <= 7) {
        return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    }

    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
};

export const sanitizeSearchKeyword = (value) =>
    trimControlChars(value)
        .replace(new RegExp(`[^A-Za-z0-9${HANGUL_RANGE} _.!@-]`, 'g'), '')
        .replace(/\s{2,}/g, ' ')
        .slice(0, 50);

export const accountValidationRules = {
    providerId: '아이디는 영문, 숫자, 밑줄(_), 점(.), 하이픈(-)만 사용할 수 있습니다.',
    email: '이메일은 영문, 숫자, @, 점(.), 밑줄(_), 하이픈(-), 더하기(+)만 사용할 수 있습니다.',
    password: '비밀번호는 영문, 숫자, 일반 특수문자만 사용할 수 있습니다.',
    nickname: '닉네임은 한글, 영문, 숫자, 밑줄(_), 점(.), 느낌표(!), 골뱅이(@), 하이픈(-)만 사용할 수 있습니다.',
    name: '이름은 한글, 영문, 공백, 점(.), 하이픈(-)만 사용할 수 있습니다.',
};
