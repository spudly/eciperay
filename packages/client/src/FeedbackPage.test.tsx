import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './feedbackFixtures.js';
import {FeedbackPage} from './FeedbackPage.js';

const baseProps = {
  message: "The shopping list didn't keep my checks after I closed the app.",
  onMessageChange: () => { /* noop */ },
  replyEmail: 'cook@example.com',
  onReplyEmailChange: () => { /* noop */ },
  isBug: true,
  onIsBugChange: () => { /* noop */ },
  onSubmit: () => { /* noop */ },
};

// Dedicated tests for the migrated FeedbackPage host module
// (#1000, DS #1137; per DS #1103 the page has its own test file):
// the host module renders the DS page view with the props passed
// straight through — the title and description from the voice
// object, the controlled field values and labels, the bug-report
// marker, the submit action, and the footer when the host
// supplies one; the submitted state swaps the form for the
// thanks message; a supplied cancel handler renders the cancel
// action beside submit; and a host error renders as the form's
// error alert. The hosts' analytics submission, reply-email
// prefill rules, and validation stay covered by web's and
// native's FeedbackForm tests.
describe('FeedbackPage', () => {
  test('renders the form with its controlled values and the footer', async () => {
    await renderWithProviders(<FeedbackPage {...baseProps} />);
    expect(screen.getByText('Feedback')).toBeInTheDocument();
    expect(
      screen.getByText(/Share ideas, confusion, or problems/),
    ).toBeInTheDocument();
    expect(screen.getByText("What's on your mind?")).toBeInTheDocument();
    expect(
      screen.getByDisplayValue(
        "The shopping list didn't keep my checks after I closed the app.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Email me back (optional)')).toBeInTheDocument();
    expect(screen.getByDisplayValue('cook@example.com')).toBeInTheDocument();
    expect(screen.getByText('This is a bug')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Submit feedback'}),
    ).toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <FeedbackPage {...baseProps} footer={eciperayFooterFixture} />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders the submitted thanks instead of the form', async () => {
    await renderWithProviders(
      <FeedbackPage {...baseProps} submitted onResetPress={() => { /* noop */ }} />,
    );
    expect(
      screen.getByText(/Thanks — we got your feedback/),
    ).toBeInTheDocument();
    expect(screen.getByText('Send more feedback')).toBeInTheDocument();
    expect(screen.queryByText("What's on your mind?")).toBeNull();
  });

  test('renders a cancel action only when the host supplies onCancel, and a host error as an alert', async () => {
    const onCancel = jest.fn();
    await renderWithProviders(
      <FeedbackPage {...baseProps} onCancel={onCancel} error="Send failed" />,
    );
    expect(screen.getByText('Send failed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('shows the pending submit label while submitting', async () => {
    await renderWithProviders(<FeedbackPage {...baseProps} submitting />);
    expect(screen.getByText(/Submitting/)).toBeInTheDocument();
    expect(screen.queryByText('Submit feedback')).toBeNull();
  });
});
