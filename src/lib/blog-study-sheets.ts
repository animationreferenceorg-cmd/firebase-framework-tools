type BlogStudySheet = {
    title: string;
    path: string;
    description: string;
    alt: string;
};

export const BLOG_STUDY_SHEETS: Readonly<Record<string, readonly BlogStudySheet[]>> = {
    'soccer-kick-animation-reference': [
        {
            title: 'Plant foot and weight transfer',
            path: '/studies/soccer-kick-animation-reference/plant-foot.svg',
            description: 'The support foot stops before the pelvis finishes traveling.',
            alt: 'A side-view pose sheet for frames 01, 05 and 08 of a sample kick, showing the approach, plant contact and weight settling over the support foot.',
        },
        {
            title: 'Swing spacing and ball contact',
            path: '/studies/soccer-kick-animation-reference/contact-spacing.svg',
            description: 'The knee travels first. The ankle covers more screen distance just before contact.',
            alt: 'A side-view pose sheet for frames 09, 11 and 12, showing the swing foot trailing, speeding up and contacting the ball while the support foot stays planted.',
        },
        {
            title: 'Follow-through and recovery',
            path: '/studies/soccer-kick-animation-reference/follow-through.svg',
            description: 'The swing leg travels after contact. Recovery starts only once the ball has left.',
            alt: 'A side-view pose sheet for frames 13, 17 and 25, showing the follow-through, swing apex and recovery step after the ball leaves.',
        },
    ],
};
