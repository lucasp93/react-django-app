import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import StarIcon from '@mui/icons-material/Star';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Keyboard, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';

// SAMPLE DATA: replace with real reviews and the real rating before publishing.
const RATING = '4.8/5';
const TESTIMONIALS = [
    {
        client: 'Laura & Daniel',
        session: 'Wedding',
        text: 'We forgot the camera was there. Every time we look at the album we find another small moment from the day that we had missed.',
    },
    {
        client: 'Marta',
        session: 'Birthday',
        text: 'The kids had a great time and so did we. The photos are full of laughter and look exactly how the party felt.',
    },
    {
        client: 'The Wilson family',
        session: 'Family',
        text: 'Patient, friendly and easy to work with. We finally have a family picture in which everybody is smiling.',
    },
];

function Testimonials() {
    return (
        <div className="w-full max-w-4xl">
            <Typography variant="h4" component="h1" align="center" gutterBottom>Testimonials</Typography>
            <Paper className="my-4 flex flex-wrap items-center justify-center gap-2 rounded-lg p-4 shadow-md">
                <StarIcon className="text-amber-400" />
                <Typography variant="h6" component="span">{RATING}</Typography>
                <Typography className="text-gray-600">average rating from client reviews</Typography>
            </Paper>
            <Swiper modules={[Navigation, Pagination, Keyboard]} navigation pagination={{ clickable: true }} keyboard loop className="rounded-lg bg-white shadow-md">
                {TESTIMONIALS.map(({ client, session, text }) => (
                    <SwiperSlide key={client}>
                        {/* The padding leaves room for the arrows and the dots. */}
                        <figure className="flex min-h-64 flex-col items-center justify-center px-14 pt-6 pb-12 text-center sm:px-20">
                            <FormatQuoteIcon color="primary" className="text-5xl" />
                            <Typography component="blockquote" variant="h6" className="mb-4 font-normal">{text}</Typography>
                            <Typography component="figcaption" className="text-gray-600">{client} · {session}</Typography>
                        </figure>
                    </SwiperSlide>
                ))}
            </Swiper>
        </div>
    );
}

export default Testimonials;
