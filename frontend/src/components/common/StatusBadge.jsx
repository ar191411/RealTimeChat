import { STATUS_COLORS } from '../../utils/constants';

const dotSizes = { xs: 'w-2 h-2', sm: 'w-2.5 h-2.5' };

export default function StatusBadge({ status = 'offline', size = 'sm' }) {
  const color = STATUS_COLORS[status] || STATUS_COLORS.offline;
  const dotSize = dotSizes[size] || dotSizes.sm;
  return (
    <span
      className={`${dotSize} rounded-full border-2 border-gray-800 absolute bottom-0 right-0 ${color}`}
    />
  );
}
