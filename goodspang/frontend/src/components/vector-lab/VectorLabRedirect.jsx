import { Navigate, useLocation } from 'react-router-dom';

export default function VectorLabRedirect() {
    const { search, hash } = useLocation();
    return <Navigate replace to={'/custom/design' + search + hash} />;
}
