package com.desafio.estoque.repository;

import com.desafio.estoque.domain.Lote;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LoteRepository extends JpaRepository<Lote, Long> {
}
