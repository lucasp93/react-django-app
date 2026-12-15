import { ReactNode } from 'react';

/** Responsive grid of cards that keeps incomplete rows centered. */
function CardGrid({ children }: { children: ReactNode }) {
    // Each width is an equal share of the row, minus the gaps between the cards.
    return (
        <div className="flex w-full flex-wrap justify-center gap-4 *:w-full sm:gap-6 sm:*:w-[calc((100%-1.5rem)/2)] lg:*:w-[calc((100%-3rem)/3)] 2xl:*:w-[calc((100%-4.5rem)/4)]">
            {children}
        </div>
    );
}

export default CardGrid;
