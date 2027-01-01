import { setDetail } from '../../kit/loft';
import { lowGraphics } from '../quality';

/** Hull builder of the Spidi Kit, with half the steps in low graphics. The models import it from here. */
setDetail(lowGraphics ? 0.5 : 1);

export * from '../../kit/loft';
