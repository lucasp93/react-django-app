import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import CollectionsIcon from '@mui/icons-material/Collections';
import WavingHandIcon from '@mui/icons-material/WavingHand';

const STEPS = [
    {
        Icon: WavingHandIcon,
        title: 'Arrive and settle in',
        text: "We meet at the location, walk through the plan for the day and look for the best light. There's no rush: the first few minutes are for getting comfortable in front of the camera.",
    },
    {
        Icon: CameraAltIcon,
        title: 'Enjoy the session',
        text: 'A relaxed mix of guided portraits and natural moments. You get simple directions when you need them, and plenty of room to just be yourselves.',
    },
    {
        Icon: CollectionsIcon,
        title: 'Relive the day',
        text: 'We finish with any last shots you would like. Afterwards the best photos are selected and carefully edited, then shared with you in an online album.',
    },
];

function Experiences() {
    return (
        <div className="w-full max-w-6xl">
            <Typography variant="h4" component="h1" className="text-center">The experience</Typography>
            <Typography className="mt-2 mb-6 text-center text-gray-600">
                What to expect on the day of your photography session.
            </Typography>
            <div className="grid gap-4 md:grid-cols-3 md:gap-6">
                {STEPS.map(({ Icon, title, text }) => (
                    <Card key={title} className="rounded-lg p-6 text-center shadow-md">
                        <Icon color="primary" className="mb-3 text-5xl" />
                        <Typography variant="h6" component="h2" gutterBottom>{title}</Typography>
                        <Typography className="text-gray-600">{text}</Typography>
                    </Card>
                ))}
            </div>
        </div>
    );
}

export default Experiences;
