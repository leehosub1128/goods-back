const AdminMembersSection = ({ isMembersLoading, members, getPrimaryRole, onReload, onRoleChange }) => (
    <section className="admin-panel">
        <div className="admin-panel-head">
            <h1>회원 관리</h1>
            <button type="button" onClick={onReload} disabled={isMembersLoading}>
                새로고침
            </button>
        </div>
        <div className="admin-table-wrap">
            <table className="admin-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>아이디</th>
                        <th>이메일</th>
                        <th>이름/닉네임</th>
                        <th>현재 권한</th>
                        <th>권한 변경</th>
                    </tr>
                </thead>
                <tbody>
                    {members.map((member) => {
                        const currentRole = getPrimaryRole(member);
                        return (
                            <tr key={member.memberId}>
                                <td>{member.memberId}</td>
                                <td>{member.providerId}</td>
                                <td>{member.email}</td>
                                <td>
                                    {member.name || '-'} / {member.nickname || '-'}
                                </td>
                                <td>{currentRole}</td>
                                <td>
                                    <select
                                        value={currentRole}
                                        onChange={(e) => onRoleChange(member.memberId, e.target.value)}
                                    >
                                        <option value="USER">USER</option>
                                        <option value="ADMIN">ADMIN</option>
                                    </select>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    </section>
);

export default AdminMembersSection;
