export function selectVersion(document, versionNo) {
    const versions = document?.versions || [];
    return versions.find((v) => Number(v.versionNo) === Number(versionNo)) ||
        versions.reduce((latest, v) => !latest || v.versionNo > latest.versionNo ? v : latest, null);
}

export function groupVariants(versions = []) {
    const groups = new Map();
    for (const version of [...versions].sort((a, b) => b.versionNo - a.versionNo)) {
        const name = version.variantName?.trim() || '기본 변형';
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(version);
    }
    return [...groups].map(([name, items]) => ({ name, versions: items }));
}
