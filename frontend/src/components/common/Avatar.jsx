import { getAvatarUrl, getInitials } from '../../utils/helpers';

const sizes = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
};

export default function Avatar({ user, size = 'md', className = '' }) {
  const sizeClass = sizes[size] || sizes.md;
  const avatarUrl = getAvatarUrl(user?.avatar);

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={user?.username || 'avatar'}
        className={`${sizeClass} rounded-full object-cover flex-shrink-0 ${className}`}
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center flex-shrink-0 font-semibold select-none bg-indigo-600 text-white ${className}`}
    >
      {getInitials(user?.username)}
    </div>
  );
}
