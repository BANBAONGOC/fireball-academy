package com.fireball.academy.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Một HLV trong ca dạy. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ShiftCoach {

    /** Họ tên HLV như ghi trên lịch */
    private String name;

    /** id tài khoản HLV nếu có tài khoản trùng họ tên (tự liên kết) */
    private String userId;

    /** VD: Học việc, Thử việc */
    private String note;
}
