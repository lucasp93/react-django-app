import type { ComponentProps } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Link from '@mui/material/Link';

/** Site pages start with a single slash. "//host" is another site. */
const isInternal = (href: string) => /^\/(?!\/)/.test(href);

function MarkdownLink({ href = '', children }: ComponentProps<'a'>) {
    if (isInternal(href)) {
        return <Link component={RouterLink} to={href}>{children}</Link>;
    }
    // An email address opens the mail program, not a tab.
    if (href.startsWith('mailto:')) return <Link href={href}>{children}</Link>;
    return <Link href={href} target="_blank" rel="noopener noreferrer">{children}</Link>;
}

export default MarkdownLink;
