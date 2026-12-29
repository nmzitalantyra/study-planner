// Break ideas shown on the study timer's break screen.
// Add, remove, or reorder entries freely.
//
// Fields:
//   name, blurb  text shown on the card
//   category     'games' | 'music' | 'read' | 'away'
//   url          optional. Cards without a url are "do this away from the screen" ideas.
//   daily        true if the game gives one puzzle a day (so it ends on its own)
//   audio        true if it needs sound (shows a headphones badge)
//
// Links open in a new tab, so the timer keeps running here.
// Many of these sites block being embedded in an iframe, which is why we link out instead.
window.BREAK_ACTIVITIES = [
    {
        name: 'Wordle',
        blurb: 'Guess the five-letter word in six tries.',
        category: 'games',
        url: 'https://www.nytimes.com/games/wordle/index.html',
        daily: true
    },
    {
        name: 'Connections',
        blurb: 'Sort 16 words into four hidden groups.',
        category: 'games',
        url: 'https://www.nytimes.com/games/connections',
        daily: true
    },
    {
        name: 'Mini Crossword',
        blurb: 'A small crossword you can finish in a couple of minutes.',
        category: 'games',
        url: 'https://www.nytimes.com/crosswords/game/mini',
        daily: true
    },
    {
        name: 'Krillion',
        blurb: 'Rare answers score best. Everyone gets the same prompts each day.',
        category: 'games',
        url: 'https://krillion.io/',
        daily: true
    },
    {
        name: 'Framed',
        blurb: 'Name the movie from a single still.',
        category: 'games',
        url: 'https://framed.wtf',
        daily: true
    },
    {
        name: 'Box Office Game',
        blurb: 'Name the top five films of a past weekend.',
        category: 'games',
        url: 'https://boxofficega.me',
        daily: true
    },
    {
        name: 'Costcodle',
        blurb: 'Guess the price of a random Costco product.',
        category: 'games',
        url: 'https://costcodle.com',
        daily: true
    },
    {
        name: 'Tradle',
        blurb: 'Guess the country from its trade exports.',
        category: 'games',
        url: 'https://games.oec.world',
        daily: true
    },
    {
        name: 'Puzzmo',
        blurb: 'A set of short daily puzzles, including poker and word games.',
        category: 'games',
        url: 'https://www.puzzmo.com',
        daily: true
    },
    {
        name: 'Songless',
        blurb: 'Name the song from a tiny audio clip.',
        category: 'music',
        url: 'https://lessgames.com/songless',
        audio: true
    },
    {
        name: 'Project Gutenberg',
        blurb: 'Free classic books. Read one short chapter or story.',
        category: 'read',
        url: 'https://www.gutenberg.org'
    },
    {
        name: 'Random Wikipedia article',
        blurb: 'Learn one random thing.',
        category: 'read',
        url: 'https://en.wikipedia.org/wiki/Special:Random'
    },
    {
        name: 'Stretch',
        blurb: 'Roll your shoulders, stretch your neck, and shake out your wrists.',
        category: 'away'
    },
    {
        name: 'Water and a snack',
        blurb: 'Refill your bottle and grab something to eat.',
        category: 'away'
    },
    {
        name: 'Rest your eyes',
        blurb: 'Look at something far away for 20 seconds.',
        category: 'away'
    },
    {
        name: 'Short walk',
        blurb: 'Walk down the hall or around the block.',
        category: 'away'
    }
];
