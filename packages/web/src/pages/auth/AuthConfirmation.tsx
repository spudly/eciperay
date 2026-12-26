import {AuthConfirmationPage} from '@spudly/ui/pages/eciperay/AuthConfirmationPage';
import {useEffect} from 'react';

type AuthConfirmationProps = {
  title: string;
  body: string;
  backLabel?: string;
  onBackPress?: () => void;
};

/**
 * Host-rendered post-submit state for the auth flows (B7 cluster C3,
 * design-system#130). The design system auth pages report the submit intent
 * only — the confirmation states (sign-up email sent, reset-link sent, password
 * updated) are host state, the same split the native app applies (its screens
 * alert and navigate instead of rendering a DS confirmation view).
 *
 * The DS AuthConfirmationPage renders the state in the same auth shell as the
 * form it follows. Its way back crosses as an href (the DS navigation rule),
 * while this host's contract stays a press callback — the callers navigate
 * through the router — so the host renders the page with a placeholder href
 * and intercepts the back link's activation, routing it to the caller's
 * callback instead of letting the browser follow the placeholder.
 *
 * The interception used to ride a `display: contents` wrapper div so the
 * page's layout stayed untouched; #815 removes the inline style, so the
 * host instead listens for clicks in the capture phase while mounted and
 * intercepts only the placeholder link (the page's sole `href="#"`
 * anchor — every real link on the page carries a real href). No wrapper
 * box is generated at all, so the page's layout is untouched exactly as
 * before.
 */
export const AuthConfirmation = ({
  title,
  body,
  backLabel,
  onBackPress,
}: AuthConfirmationProps) => {
  useEffect(() => {
    if (!onBackPress) {
      return undefined;
    }
    const handleClickCapture = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) {
        return;
      }
      const anchor = event.target.closest('a');
      if (anchor && anchor.getAttribute('href') === '#') {
        event.preventDefault();
        onBackPress();
      }
    };
    document.addEventListener('click', handleClickCapture, true);
    return () => {
      document.removeEventListener('click', handleClickCapture, true);
    };
  }, [onBackPress]);

  if (!backLabel || !onBackPress) {
    return (
      <AuthConfirmationPage
        title={title}
        body={body}
      />
    );
  }

  return (
    <AuthConfirmationPage
      title={title}
      body={body}
      backLabel={backLabel}
      backHref="#"
    />
  );
};
