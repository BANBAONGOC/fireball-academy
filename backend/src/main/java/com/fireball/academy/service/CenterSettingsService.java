package com.fireball.academy.service;

import com.fireball.academy.dto.request.CenterSettingsRequest;
import com.fireball.academy.model.CenterSettings;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.CenterSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CenterSettingsService {

    private final CenterSettingsRepository repository;

    public CenterSettings get() {
        return repository.findById(CenterSettings.MAIN_ID).orElseGet(() -> repository.save(
                CenterSettings.builder().id(CenterSettings.MAIN_ID).name("Fireball Academy").build()));
    }

    public CenterSettings update(User actor, CenterSettingsRequest req) {
        CenterSettings s = get();
        s.setName(req.getName().trim());
        s.setSlogan(blank(req.getSlogan()));
        s.setAddress(blank(req.getAddress()));
        s.setHotline(blank(req.getHotline()));
        s.setEmail(blank(req.getEmail()));
        s.setOpeningHours(blank(req.getOpeningHours()));
        s.setRules(req.getRules() == null ? List.of() : req.getRules().stream()
                .filter(r -> r != null && !r.isBlank()).map(String::trim).toList());

        Set<String> seen = new HashSet<>();
        List<CenterSettings.ClassOption> classes = req.getClasses() == null ? List.of() : req.getClasses().stream()
                .map(c -> new CenterSettings.ClassOption(c.getName().trim(), c.getFee(), blank(c.getAgeRange())))
                .toList();
        for (CenterSettings.ClassOption c : classes) {
            if (!seen.add(c.getName().toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lớp \"" + c.getName() + "\" bị trùng tên");
            }
        }
        s.setClasses(classes);
        s.setUpdatedBy(actor.getFullName());
        return repository.save(s);
    }

    private static String blank(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}
