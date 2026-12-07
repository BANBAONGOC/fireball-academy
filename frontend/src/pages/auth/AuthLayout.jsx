import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronDown, Eye, EyeOff, GraduationCap, LandPlot, Phone, Trophy } from 'lucide-react';
import homeApi, { DEFAULT_HOTLINE, telHref } from '../../api/homeApi';
import logo from '../../assets/home/logo-fireball.png';
import photo from '../../assets/home/niem-vui-ghi-ban.jpg';
import './auth.css';

const STRENGTHS = [[GraduationCap, 'HLV chuyên nghiệp'], [LandPlot, 'Sân cỏ tiêu chuẩn'], [Trophy, 'Phát triển toàn diện']];

/** Ô nhập có nhãn, biểu tượng và lỗi bên dưới. type="password" có nút hiện / ẩn; có options thì là ô chọn. */
export function AuthField({ label, hint, icon: Icon, error, type = 'text', options, placeholder, ...input }) {
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  const common = { id: input.name, 'aria-invalid': !!error, 'aria-describedby': error ? `${input.name}-error` : undefined, ...input };
  return (
    <div className="au-field">
      <label htmlFor={input.name}>{label}{hint && <small>{hint}</small>}</label>
      <div className={error ? 'has-error' : ''}>
        <Icon aria-hidden="true" />
        {options ? (
          <>
            <select {...common}>
              <option value="">{placeholder}</option>
              {options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
            <ChevronDown className="au-caret" aria-hidden="true" />
          </>
        ) : <input type={isPassword && show ? 'text' : type} {...common} />}
        {isPassword && (
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{show ? <EyeOff /> : <Eye />}</button>
        )}
      </div>
      {error && <p id={`${input.name}-error`}>{error}</p>}
    </div>
  );
}

export function AuthSubmit({ loading, loadingText, children }) {
  return <button type="submit" className="au-submit" disabled={loading}>{loading ? loadingText : <>{children}<ArrowRight aria-hidden="true" /></>}</button>;
}

/** Khung chung của trang Đăng nhập và Đăng ký. onInfo nhận dữ liệu trang chủ (hotline, danh sách sân). */
export default function AuthLayout({ title, intro, wide, onInfo, children }) {
  const [hotline, setHotline] = useState(DEFAULT_HOTLINE);
  useEffect(() => {
    let alive = true;
    homeApi.get().then((d) => {
      if (!alive) return;
      if (d.hotline) setHotline(d.hotline);
      onInfo?.(d);
    }).catch(() => {});
    return () => { alive = false; };
  }, [onInfo]);

  return (
    <div className="au">
      <header>
        <Link to="/"><img src={logo} alt="Fireball Football Academy for Kids" /></Link>
        <a className="au-hotline" href={telHref(hotline)} aria-label={`Gọi trung tâm ${hotline}`}><Phone aria-hidden="true" /><span>{hotline}</span></a>
        <Link to="/" className="au-home"><ArrowLeft aria-hidden="true" />Về trang chủ</Link>
      </header>
      <main style={{ '--photo': `url("${photo}")` }}>
        <div className="au-hero">
          <p><span>Ươm mầm tài năng,</span><span>kiến tạo tương lai</span></p>
          <ul>{STRENGTHS.map(([Icon, text]) => <li key={text}><Icon aria-hidden="true" />{text}</li>)}</ul>
        </div>
        <section className={wide ? 'au-card is-wide' : 'au-card'}>
          <h1>{title}</h1>
          <p className="au-intro">{intro}</p>
          {children}
        </section>
      </main>
    </div>
  );
}
