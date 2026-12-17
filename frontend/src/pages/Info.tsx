// Experiences Testimonials
// Birthday Family Wedding

import { useTranslation } from 'react-i18next';

function Info() {
    const { t } = useTranslation();
    return (
        <div>
            {t('navBar.portfolio')}
        </div>
    )
}

export default Info;