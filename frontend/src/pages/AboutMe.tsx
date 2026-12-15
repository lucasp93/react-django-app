import Typography from '@mui/material/Typography';

// SAMPLE DATA: replace with the photographer's real photo and story before publishing.
const PHOTO_URL = 'https://picsum.photos/id/125/1200/800.jpg';
const PARAGRAPHS = [
    "Hi, and welcome! I'm a photographer who loves telling the stories of real people: the nervous laugh before the ceremony, the candles on the cake, the hug nobody planned.",
    'My interest in photography started with an old family camera and a lot of wasted film. Over time that hobby became my job, and today I photograph weddings, birthdays and family sessions.',
    'I like to work in a calm and natural way, with simple directions and plenty of room for you to be yourselves. My goal is that you enjoy the day, and that the photos take you back to it every time you see them.',
    "If you have an idea in mind, or just want to know more, send me a message from the contact page. I'd love to hear from you.",
];

function AboutMe() {
    return (
        <div className="my-auto grid w-full max-w-6xl gap-6 md:grid-cols-2 md:gap-10 lg:gap-16">
            {/* On wide screens the photo fills the height of the text next to it. */}
            <div className="relative aspect-3/2 overflow-hidden rounded-lg bg-gray-300 shadow-md md:aspect-auto md:min-h-96">
                <img src={PHOTO_URL} alt="The photographer" className="absolute inset-0 size-full object-cover" />
            </div>
            <div className="flex flex-col justify-center gap-4">
                <Typography variant="h4" component="h1">About Me</Typography>
                {PARAGRAPHS.map((text) => (
                    <Typography key={text} className="text-gray-700">{text}</Typography>
                ))}
            </div>
        </div>
    );
}

export default AboutMe;
