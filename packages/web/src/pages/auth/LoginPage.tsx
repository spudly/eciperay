import {
  errorMessage,
  useAuth,
  useSupabaseClient,
  validateAuthEmail,
} from '@eciperay/client';
import {useState} from 'react';
import {Navigate} from 'react-router-dom';

import {SignInPage as SignInPageView} from '@spudly/ui/pages/eciperay/SignInPage';

import {AuthenticatedPageHead} from '../../components/AuthenticatedPageHead.js';
import {eciperay} from '../../lib/api.js';

export const LoginPage = () => {
  const {session, isLoading} = useAuth();
  const supabase = useSupabaseClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  if (!isLoading && session) {
    return (
      <Navigate
        to="/"
        replace
      />
    );
  }

  const handleSignIn = async () => {
    const validationError = validateAuthEmail(email);
    if (validationError) {
      setEmailError(validationError);
      return;
    }
    setEmailError(null);
    setLoading(true);
    setError(null);
    try {
      const {error: signInError} = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        throw signInError;
      }
      await eciperay.auth.syncUser();
    } catch (error_) {
      setError(errorMessage(error_));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthenticatedPageHead pageTitle="Sign in" />
      <SignInPageView
        email={email}
        password={password}
        onEmailChange={value => {
          setEmail(value);
          setEmailError(null);
        }}
        onPasswordChange={setPassword}
        loading={loading}
        error={error}
        emailError={emailError}
        onSubmit={() => {
          void handleSignIn();
        }}
        signUpHref="/signup"
        forgotPasswordHref="/forgot-password"
      />
    </>
  );
};
