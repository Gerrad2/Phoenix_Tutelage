/**
 * ExamRail
 *
 * The JAMB and WAEC cards. On phones they form a horizontal row that you swipe
 * sideways, with each card snapping into place. On extra-large screens they
 * become two columns.
 */

import Image from 'next/image';
import Link from 'next/link';
import { Icon, ICONS } from '../ui/icon';
import { HOME } from '../../content/home';
import { SectionHeading } from './band';

export function ExamRail() {
    return (
        <>
            <SectionHeading kicker={HOME.exams.kicker} title={HOME.exams.title} text={HOME.exams.text} />

            {/* -mx-4 and px-4 let the row reach the screen edges on phones, so the next card
          peeks in and invites a swipe. [scrollbar-width:none] hides the scrollbar.
          xl:grid switches to two columns on large screens. */}
            <ul className="-mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:px-0 xl:grid xl:grid-cols-2 xl:overflow-visible">
                {HOME.exams.items.map((exam) => (
                    // w-[80%]: each card takes most of a phone's width. shrink-0 stops the cards squashing.
                    <li key={exam.title} className="w-[80%] shrink-0 snap-start sm:w-[55%] md:w-[45%] xl:w-auto">
                        {/* The whole card is one link, so the entire card is the tap target. */}
                        <Link
                            href={exam.href}
                            className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                        >
                            <div className="flex items-center justify-between gap-3">
                                <Image src={exam.logo} alt={exam.logoAlt} width={64} height={64} className="h-14 w-14 object-contain" />
                                <span className={`rounded-full px-3 py-1 text-xs font-bold text-white ${exam.accent}`}>{exam.badge}</span>
                            </div>

                            <h3 className="mt-5 text-2xl font-extrabold">{exam.title}</h3>
                            <p className="mt-2 text-slate-600">{exam.text}</p>

                            {/* mt-auto pushes the link to the bottom, so the cards line up when side by side. */}
                            <span className="mt-auto inline-flex items-center gap-2 pt-6 font-bold text-brand-blue">
                                {exam.cta}
                                <Icon d={ICONS.arrow} className="h-4 w-4" />
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </>
    );
}