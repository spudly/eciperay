import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {RecipeSharingView} from './RecipeSharingView.js';

// RecipeSharingView (#1016): the sharing section copied with RecipeDetailPage —
// visibility radio group, public warning, publishing consent, save, share-link
// and permalink actions, all caller-controlled, plus its loading skeleton.
const options = [
  {value: 'private', label: 'Private', description: 'Only you'},
  {value: 'public', label: 'Public'},
];

describe('RecipeSharingView', () => {
  test('renders the default title and options and reports a change', async () => {
    const onValueChange = jest.fn();
    await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={onValueChange} />,
    );
    expect(screen.getByText('Sharing')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Public'));
    expect(onValueChange).toHaveBeenCalledWith('public');
  });

  test('renders a custom title and the public warning', async () => {
    await renderWithProviders(
      <RecipeSharingView options={options} value="public" onValueChange={jest.fn()} title="Visibility" publicWarning="Anyone can see this" />,
    );
    expect(screen.getByText('Visibility')).toBeInTheDocument();
    expect(screen.getByText('Anyone can see this')).toBeInTheDocument();
  });

  test('renders consent with a string description and toggles it', async () => {
    const onConsentCheckedChange = jest.fn();
    await renderWithProviders(
      <RecipeSharingView
        options={options}
        value="private"
        onValueChange={jest.fn()}
        consentDescription="You agree to publish"
        onConsentCheckedChange={onConsentCheckedChange}
      />,
    );
    expect(screen.getByText('You agree to publish')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Publishing consent'));
    expect(onConsentCheckedChange).toHaveBeenCalledWith(true);
  });

  test('renders consent description spans with text and link spans', async () => {
    await renderWithProviders(
      <RecipeSharingView
        options={options}
        value="private"
        onValueChange={jest.fn()}
        consentLabel="I agree"
        consentDescription={[
          {type: 'text', text: 'See the '},
          {type: 'link', label: 'terms', href: 'https://example.com/terms'},
          {type: 'text', text: ' first'},
        ]}
        onConsentCheckedChange={jest.fn()}
      />,
    );
    expect(screen.getByText('terms')).toBeInTheDocument();
    expect(screen.getByText(/See the/)).toBeInTheDocument();
  });

  test('gates Save on required consent and fires it when allowed', async () => {
    const onSave = jest.fn();
    const first = await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={jest.fn()} onSave={onSave} consentRequired onConsentCheckedChange={jest.fn()} />,
    );
    expect(screen.getByRole('button', {name: 'Save visibility'})).toBeDisabled();
    first.unmount();
    await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={jest.fn()} onSave={onSave} consentRequired consentChecked onConsentCheckedChange={jest.fn()} saveLabel="Save it" />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Save it'}));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  test('shows the pending save label while pending', async () => {
    await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={jest.fn()} onSave={jest.fn()} pending />,
    );
    expect(screen.getByRole('button', {name: 'Saving…'})).toBeDisabled();
  });

  test('renders custom pending label', async () => {
    await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={jest.fn()} onSave={jest.fn()} pending savePendingLabel="Working" saveLabel="Go" />,
    );
    expect(screen.getByRole('button', {name: 'Working'})).toBeInTheDocument();
  });

  test('rotates and copies the share link', async () => {
    const onRotateShareLink = jest.fn();
    const onCopyShareLink = jest.fn();
    await renderWithProviders(
      <RecipeSharingView
        options={options}
        value="private"
        onValueChange={jest.fn()}
        onRotateShareLink={onRotateShareLink}
        shareLinkUrl="https://example.com/s/abc"
        onCopyShareLink={onCopyShareLink}
      />,
    );
    expect(screen.getByText('Anyone with this link can view this recipe.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Generate share link'}));
    expect(onRotateShareLink).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {name: 'Copy share link'}));
    expect(onCopyShareLink).toHaveBeenCalledTimes(1);
  });

  test('omits the copy button without a url or without a copy handler, and disables rotate while pending', async () => {
    const first = await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={jest.fn()} onRotateShareLink={jest.fn()} shareLinkPending rotateShareLinkLabel="Rotate" shareLinkLabel="Link info" />,
    );
    expect(screen.queryByRole('button', {name: 'Copy share link'})).toBeNull();
    expect(screen.getByRole('button', {name: 'Rotate'})).toBeDisabled();
    first.unmount();
    const second = await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={jest.fn()} onRotateShareLink={jest.fn()} onCopyShareLink={jest.fn()} copyShareLinkLabel="Copy it" />,
    );
    expect(second.queryByRole('button', {name: 'Copy it'})).toBeNull();
  });

  test('renders and copies the permalink', async () => {
    const onCopyPermalink = jest.fn();
    await renderWithProviders(
      <RecipeSharingView options={options} value="public" onValueChange={jest.fn()} permalinkUrl="https://example.com/r/xyz" onCopyPermalink={onCopyPermalink} />,
    );
    expect(screen.getByText('Public link')).toBeInTheDocument();
    expect(screen.getByText('https://example.com/r/xyz')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Copy public link'}));
    expect(onCopyPermalink).toHaveBeenCalledTimes(1);
  });

  test('omits the permalink without a copy handler and uses custom labels', async () => {
    const first = await renderWithProviders(
      <RecipeSharingView options={options} value="public" onValueChange={jest.fn()} permalinkUrl="https://example.com/r/xyz" />,
    );
    expect(first.queryByText('https://example.com/r/xyz')).toBeNull();
    first.unmount();
    await renderWithProviders(
      <RecipeSharingView options={options} value="public" onValueChange={jest.fn()} permalinkUrl="https://example.com/r/xyz" onCopyPermalink={jest.fn()} permalinkLabel="Permalink" copyPermalinkLabel="Copy link" />,
    );
    expect(screen.getByText('Permalink')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Copy link'})).toBeInTheDocument();
  });

  test('renders the loading skeleton across all sections', async () => {
    await renderWithProviders(
      <RecipeSharingView
        options={options}
        value="private"
        onValueChange={jest.fn()}
        loading
        publicWarning="Anyone can see this"
        consentDescription="You agree"
        onConsentCheckedChange={jest.fn()}
        onRotateShareLink={jest.fn()}
        shareLinkUrl="https://example.com/s/abc"
        onCopyShareLink={jest.fn()}
        permalinkUrl="https://example.com/r/xyz"
        onCopyPermalink={jest.fn()}
      />,
    );
    expect(screen.queryByText('Sharing')).toBeNull();
    expect(screen.queryByText('https://example.com/r/xyz')).toBeNull();
  });

  test('renders the loading skeleton with bare sections', async () => {
    await renderWithProviders(
      <RecipeSharingView options={options} value="private" onValueChange={jest.fn()} loading onConsentCheckedChange={jest.fn()} />,
    );
    expect(screen.queryByText('Private')).toBeNull();
  });
});
