const VARIANT_CLASSES = {
  primary: 'bg-[#2E7D00] text-white shadow-[0_4px_12px_rgba(46,125,0,0.28)] hover:bg-[#246300]',
  blue: 'bg-[#006BB3] text-white shadow-[0_4px_12px_rgba(0,107,179,0.28)] hover:bg-[#005794]',
  secondary: 'bg-[#EDFBD0] text-[#256600] border-2 border-[#B6E076] shadow-[0_2px_8px_rgba(46,125,0,0.12)] hover:bg-[#E1F6BA]',
  danger: 'bg-[#C62828] text-white shadow-[0_4px_12px_rgba(198,40,40,0.25)] hover:bg-[#AD2222]',
  yellow: 'bg-[#FFC800] text-[#4A3200] shadow-[0_4px_12px_rgba(180,130,0,0.28)] hover:bg-[#F2BE00]',
  ghost: 'bg-white border-2 border-[#D4D4D4] text-[#333333] shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:bg-[#F5F5F5]',
  'dark-primary': 'bg-white text-[#100F3E] shadow-[0_4px_12px_rgba(0,0,0,0.18)] hover:bg-[#E8F6FD]',
};

const DuoButton = ({
  children,
  variant = 'primary',
  size = 'normal',
  disabled,
  className = '',
  type = 'button',
  ...props
}) => {
  const sizeClasses =
    size === 'small'
      ? 'h-[38px] px-[16px] text-[13px] rounded-[12px]'
      : 'h-[50px] px-[20px] text-[15px] rounded-[14px]';

  const variantClasses = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const disabledClasses = disabled ? 'opacity-50 pointer-events-none shadow-none' : '';

  return (
    <button
      type={type}
      className={`duo-press font-extrabold flex items-center justify-center gap-2 cursor-pointer w-full tracking-[0.1px] ${sizeClasses} ${variantClasses} ${disabledClasses} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};

export default DuoButton;
