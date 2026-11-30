import {useAuth} from '@eciperay/client';
import {Navigate, Outlet} from 'react-router-dom';

export const AuthGuard = () => {
  const {session, isLoading} = useAuth();

  // #667: while auth resolves there is no DS page/view on this route to
  // carry a `loading` prop (the outlet's page mounts only once the guard
  // settles), so the guard renders nothing instead of the retired local
  // spinner gate.
  if (isLoading) {
    return null;
  }

  if (!session) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return <Outlet />;
};
