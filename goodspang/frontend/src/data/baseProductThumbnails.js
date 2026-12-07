// Only the platform's named blanks get illustrations. Never substitute an unrelated seller's photo.
const blankArt = new Map([
    ['하드폰 케이스', 'phone-case.jpg'],
    ['반팔 티셔츠', 't-shirt-plain.jpg'],
    ['긴팔 티셔츠', 'long-sleeve-plain.jpg'],
    ['아크릴 키링', 'keyring.jpg'],
    ['디자인 요청 기본 상품', 'design.svg'],
]);

export function blankThumbnail(name) {
    const file = blankArt.get(name);
    return file ? '/images/categories/' + file : '';
}
