package com.fireball.academy.service;

import com.fireball.academy.dto.request.EquipmentRequest;
import com.fireball.academy.model.Equipment;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.EquipmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

/**
 * Đồ tập theo sân (field = tên cơ sở). Xem: ADMIN, MANAGER, COACH — thêm/sửa/xóa: ADMIN, MANAGER.
 * Quản lý / HLV chỉ thao tác được trên sân thuộc phạm vi của mình (AccessScopeService).
 */
@Service
@RequiredArgsConstructor
public class EquipmentService {

    private static final Sort ORDER = Sort.by("field").ascending().and(Sort.by("name").ascending());

    private final EquipmentRepository equipmentRepository;
    private final AccessScopeService scope;

    /** Danh sách không lọc theo người dùng – chỉ dùng cho tác vụ nội bộ của hệ thống. */
    public List<Equipment> list(String field) {
        return field == null || field.isBlank()
                ? equipmentRepository.findAll(ORDER)
                : equipmentRepository.findByField(field, ORDER);
    }

    /** Danh sách đồ tập người dùng được xem. */
    public List<Equipment> list(User actor, String field) {
        if (field != null && !field.isBlank()) {
            scope.check(actor, field);
        }
        List<Equipment> all = list(field);
        Set<String> allowed = scope.facilitiesOf(actor);
        return allowed == null ? all : all.stream().filter(e -> allowed.contains(e.getField())).toList();
    }

    public Equipment create(User actor, EquipmentRequest req) {
        Equipment e = new Equipment();
        apply(e, req, actor);
        return equipmentRepository.save(e);
    }

    public Equipment update(User actor, String id, EquipmentRequest req) {
        Equipment e = equipmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đồ tập"));
        apply(e, req, actor);
        return equipmentRepository.save(e);
    }

    public void delete(User actor, String id) {
        Equipment e = equipmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đồ tập"));
        scope.check(actor, e.getField());
        equipmentRepository.deleteById(id);
    }

    public void delete(String id) {
        if (!equipmentRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đồ tập");
        }
        equipmentRepository.deleteById(id);
    }

    private void apply(Equipment e, EquipmentRequest req, User actor) {
        String field = req.getField().trim();
        String name = req.getName().trim();
        // Chỉ được thao tác trên sân thuộc phạm vi (cả sân cũ khi đổi sân, và sân mới)
        if (e.getField() != null) {
            scope.check(actor, e.getField());
        }
        scope.check(actor, field);
        if (req.getDamagedQuantity() > req.getQuantity()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số lượng hỏng không được lớn hơn tổng số lượng");
        }
        // Mỗi loại đồ tập chỉ có 1 dòng trên mỗi sân
        equipmentRepository.findByFieldAndName(field, name)
                .filter(other -> !other.getId().equals(e.getId()))
                .ifPresent(other -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "\"" + name + "\" đã có ở " + field + ". Hãy sửa số lượng của dòng đó.");
                });
        e.setField(field);
        e.setName(name);
        e.setCategory(req.getCategory() == null ? "OTHER" : req.getCategory());
        e.setQuantity(req.getQuantity());
        e.setDamagedQuantity(req.getDamagedQuantity());
        e.setUnit(req.getUnit() == null || req.getUnit().isBlank() ? null : req.getUnit().trim());
        e.setNote(req.getNote() == null || req.getNote().isBlank() ? null : req.getNote().trim());
        e.setUpdatedBy(actor.getFullName());
    }
}
