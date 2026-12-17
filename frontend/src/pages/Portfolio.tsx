// Birthday Family Wedding

import { useTranslation } from 'react-i18next';

function Portfolio() {
    const { t } = useTranslation();
    return (
        <div>
            {t('navBar.portfolio')}
        </div>
    )
}

export default Portfolio;