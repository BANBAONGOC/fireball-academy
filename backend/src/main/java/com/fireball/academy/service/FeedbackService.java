package com.fireball.academy.service;

import com.fireball.academy.dto.request.FeedbackRequest;
import com.fireball.academy.dto.request.FeedbackUpdateRequest;
import com.fireball.academy.model.Feedback;
import com.fireball.academy.model.User;
import com.fireball.academy.repository.FeedbackRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;

    public Feedback create(User parent, FeedbackRequest req) {
        Feedback feedback = Feedback.builder()
                .parentId(parent.getId())
                .parentName(parent.getFullName())
                .parentPhone(parent.getPhone())
                .category(req.getCategory() == null ? "OTHER" : req.getCategory())
                .subject(req.getSubject().trim())
                .content(req.getContent().trim())
                .status("NEW")
                .build();
        return feedbackRepository.save(feedback);
    }

    public List<Feedback> findMine(User parent) {
        return feedbackRepository.findByParentIdOrderByCreatedAtDesc(parent.getId());
    }

    public List<Feedback> findAll(String status) {
        return status == null || status.isBlank()
                ? feedbackRepository.findAllByOrderByCreatedAtDesc()
                : feedbackRepository.findByStatusOrderByCreatedAtDesc(status);
    }

    public Feedback update(User staff, String id, FeedbackUpdateRequest req) {
        Feedback feedback = feedbackRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phản ánh"));
        if (req.getStatus() != null) {
            feedback.setStatus(req.getStatus());
        }
        if (req.getResponse() != null && !req.getResponse().isBlank()) {
            feedback.setResponse(req.getResponse().trim());
            feedback.setRespondedBy(staff.getFullName());
            feedback.setRespondedAt(Instant.now());
        }
        return feedbackRepository.save(feedback);
    }
}
