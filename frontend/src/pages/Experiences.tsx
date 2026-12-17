import { useTranslation } from 'react-i18next';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { EXPERIENCE_STEPS } from '../constants/app.constant';

function Experiences() {
    const { t } = useTranslation();
    return (
        <div className="w-full max-w-6xl">
            <Typography variant="h4" component="h1" className="text-center">{t('experiencesPage.title')}</Typography>
            <Typography className="mt-2 mb-6 text-center text-gray-600">
                {t('experiencesPage.subtitle')}
            </Typography>
            <div className="grid gap-4 md:grid-cols-3 md:gap-6">
                {EXPERIENCE_STEPS.map(({ Icon, key }) => (
                    <Card key={key} className="rounded-lg p-6 text-center shadow-md">
                        <Icon color="primary" className="mb-3 text-5xl" />
                        <Typography variant="h6" component="h2" gutterBottom>{t(`experiencesPage.${key}.title`)}</Typography>
                        <Typography className="text-gray-600">{t(`experiencesPage.${key}.text`)}</Typography>
                    </Card>
                ))}
            </div>
        </div>
    );
}

export default Experiences;
