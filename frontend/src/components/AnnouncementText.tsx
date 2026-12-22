import type { ComponentProps } from 'react';
import ReactMarkdown from 'react-markdown';
import MarkdownLink from './MarkdownLink';

// Outside the component: new component types on each render would remount the links while they are clicked.
const COMPONENTS: ComponentProps<typeof ReactMarkdown>['components'] = { a: MarkdownLink };

/** The text of an announcement as Markdown: bold, italics and links. */
function AnnouncementText({ children }: { children: string }) {
    return (
        <div className="[&_a]:font-semibold [&_a]:text-inherit [&_a]:underline">
            <ReactMarkdown allowedElements={['p', 'strong', 'em', 'a']} unwrapDisallowed components={COMPONENTS}>
                {children}
            </ReactMarkdown>
        </div>
    );
}

export default AnnouncementText;
