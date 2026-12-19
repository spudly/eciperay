import {render, screen} from '@testing-library/react';

import {DocumentOriginProvider, useDocumentOrigin} from './documentOrigin.js';

const OriginProbe = () => <div>{useDocumentOrigin()}</div>;

describe('useDocumentOrigin', () => {
  test('returns the origin supplied by the provider (the SSR request origin)', () => {
    render(
      <DocumentOriginProvider origin="https://www.eciperay.com">
        <OriginProbe />
      </DocumentOriginProvider>,
    );

    expect(screen.getByText('https://www.eciperay.com')).toBeInTheDocument();
  });

  test('falls back to the document origin without a provider', () => {
    render(<OriginProbe />);

    expect(screen.getByText(window.location.origin)).toBeInTheDocument();
  });
});
