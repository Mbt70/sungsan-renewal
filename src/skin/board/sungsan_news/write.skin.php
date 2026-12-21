<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

global $sungsan_groups;

$sungsan_write_mode = isset($w) ? $w : '';
$sungsan_write_action_url = isset($action_url) ? $action_url : '';
$sungsan_write_subject = isset($subject) ? $subject : '';
$sungsan_write_content = isset($content) ? $content : '';
$sungsan_write_board_id = isset($bo_table) ? $bo_table : 'news';
$sungsan_write_wr_id = isset($wr_id) ? (int) $wr_id : 0;
$sungsan_write_sca = isset($sca) ? $sca : '';
$sungsan_write_sfl = isset($sfl) ? $sfl : '';
$sungsan_write_stx = isset($stx) ? $stx : '';
$sungsan_write_spt = isset($spt) ? $spt : '';
$sungsan_write_sst = isset($sst) ? $sst : '';
$sungsan_write_sod = isset($sod) ? $sod : '';
$sungsan_write_page = isset($page) ? (int) $page : 0;
$sungsan_option_hidden = isset($option_hidden) ? $option_hidden : '';
$sungsan_write_uses_files = isset($is_file) ? (bool) $is_file : false;
$sungsan_write_file_count = isset($file_count) ? max(0, (int) $file_count) : 0;
$sungsan_write_files = (isset($file) && is_array($file)) ? $file : array();
$sungsan_uses_captcha = !empty($is_use_captcha);
$sungsan_captcha_html = isset($captcha_html) ? $captcha_html : '';
$sungsan_editor_js = isset($editor_js) ? $editor_js : '';
// 게시판 DHTML 에디터 설정이 켜져 있으면 리치 에디터로, 꺼져 있으면 일반 입력칸으로(되돌리기 쉬움).
$sungsan_use_editor = !empty($is_dhtml_editor) && isset($editor_html) && $editor_html !== '';
$sungsan_editor_name = (isset($config['cf_editor']) && $config['cf_editor'] !== '') ? $config['cf_editor'] : '';
$sungsan_captcha_js = isset($captcha_js) ? $captcha_js : '';
$visibility = isset($write['wr_2']) && $write['wr_2'] ? $write['wr_2'] : 'member';
$group_slug = isset($write['wr_1']) ? $write['wr_1'] : '';
$sungsan_event_start_date = isset($write['wr_3']) ? $write['wr_3'] : '';
$sungsan_event_end_date = isset($write['wr_4']) ? $write['wr_4'] : '';
$legacy_board_id = isset($write['wr_5']) ? get_text($write['wr_5']) : '';
$legacy_post_id = isset($write['wr_6']) ? get_text($write['wr_6']) : '';
$review_flag = isset($write['wr_7']) ? get_text($write['wr_7']) : '';
$review_reason = isset($write['wr_8']) ? get_text($write['wr_8']) : '';
$sungsan_write_list_href = isset($list_href) ? $list_href : get_pretty_url($sungsan_write_board_id);
$sungsan_cancel_url = ($sungsan_write_mode === 'u' && $sungsan_write_wr_id > 0) ? get_pretty_url($sungsan_write_board_id, $sungsan_write_wr_id) : $sungsan_write_list_href;
$sungsan_upload_limit_mb = isset($board['bo_upload_size']) ? max(1, (int) ceil((int) $board['bo_upload_size'] / 1048576)) : 10;
$sungsan_attachment_accept = '.jpg,.jpeg,.png,.gif,.webp,.mp4,.mov,.webm,.pdf,.hwp,.hwpx,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt';
$sungsan_news_category_options = sungsan_get_news_categories(isset($board) ? $board : array());
$sungsan_event_category = sungsan_get_news_category_at($sungsan_news_category_options, '행사', 1);
$sungsan_show_event_fields = (isset($ca_name) && $ca_name === $sungsan_event_category) || $sungsan_event_start_date !== '' || $sungsan_event_end_date !== '';
$sungsan_organization_group_options = function_exists('sungsan_get_organization_groups') ? sungsan_get_organization_groups() : $sungsan_groups;
$sungsan_visibility_options = array('public', 'member', 'officer');
$sungsan_submit_label = $sungsan_write_mode === 'u' ? '수정 완료' : '공지 등록';
$sungsan_write_min = isset($write_min) ? (int) $write_min : 0;
$sungsan_write_max = isset($write_max) ? (int) $write_max : 0;
?>
<script>
var char_min = parseInt(<?php echo $sungsan_write_min; ?>, 10);
var char_max = parseInt(<?php echo $sungsan_write_max; ?>, 10);
</script>

<section class="ss-section ss-write-page">
    <div class="ss-container">
        <h1 class="ss-section-title"><?php echo $sungsan_write_mode === 'u' ? '공지 수정' : '공지 글쓰기'; ?></h1>
        <p id="ss-write-required-help" class="ss-form-help ss-form-summary">종류, 제목, 본문은 필수입니다. 소속과 공개 범위는 글의 성격에 맞게 선택해 주세요.</p>
        <form name="fwrite" id="fwrite" action="<?php echo get_text($sungsan_write_action_url); ?>" onsubmit="return fwrite_submit(this);" method="post" enctype="multipart/form-data" autocomplete="off" class="ss-form-grid ss-write-form" data-board-write-form>
            <input type="hidden" name="uid" value="<?php echo get_uniqid(); ?>">
            <input type="hidden" name="w" value="<?php echo get_text($sungsan_write_mode); ?>">
            <input type="hidden" name="bo_table" value="<?php echo get_text($sungsan_write_board_id); ?>">
            <input type="hidden" name="wr_id" value="<?php echo (int) $sungsan_write_wr_id; ?>">
            <input type="hidden" name="sca" value="<?php echo get_text($sungsan_write_sca); ?>">
            <input type="hidden" name="sfl" value="<?php echo get_text($sungsan_write_sfl); ?>">
            <input type="hidden" name="stx" value="<?php echo get_text($sungsan_write_stx); ?>">
            <input type="hidden" name="spt" value="<?php echo get_text($sungsan_write_spt); ?>">
            <input type="hidden" name="sst" value="<?php echo get_text($sungsan_write_sst); ?>">
            <input type="hidden" name="sod" value="<?php echo get_text($sungsan_write_sod); ?>">
            <input type="hidden" name="page" value="<?php echo (int) $sungsan_write_page; ?>">
            <input type="hidden" name="wr_5" value="<?php echo get_text($legacy_board_id); ?>">
            <input type="hidden" name="wr_6" value="<?php echo get_text($legacy_post_id); ?>">
            <input type="hidden" name="wr_7" value="<?php echo get_text($review_flag); ?>">
            <input type="hidden" name="wr_8" value="<?php echo get_text($review_reason); ?>">
            <?php echo $sungsan_option_hidden; ?>

            <div class="ss-write-section ss-write-section-main">
                <div class="ss-write-section-heading">
                    <h2>기본 정보</h2>
                    <p>목록과 홈에 함께 표시되는 정보입니다.</p>
                </div>

                <div class="ss-field">
                    <label for="wr_subject">제목 <span class="ss-required">필수</span></label>
                    <input id="wr_subject" name="wr_subject" value="<?php echo get_text($sungsan_write_subject); ?>" required aria-describedby="ss-write-required-help">
                </div>

                <p id="ss-news-meta-help" class="ss-form-help">소속, 공개 범위, 행사일은 공지 목록에서 함께 보입니다. 해당 사항이 없으면 소속 없음과 기본 공개 범위를 그대로 두어도 됩니다.</p>

                <div class="ss-card-grid">
                    <div class="ss-field">
                        <label for="ca_name">종류 <span class="ss-required">필수</span></label>
                        <select id="ca_name" name="ca_name" required aria-describedby="ss-write-required-help">
                            <option value="">종류 선택</option>
                            <?php foreach ($sungsan_news_category_options as $category) { ?>
                                <option value="<?php echo get_text($category); ?>"<?php echo sungsan_selected(isset($ca_name) ? $ca_name : '', $category); ?>><?php echo get_text($category); ?></option>
                            <?php } ?>
                        </select>
                    </div>
                    <div class="ss-field">
                        <label for="wr_1">소속</label>
                        <select id="wr_1" name="wr_1" aria-describedby="ss-news-meta-help">
                            <option value="">소속 없음</option>
                            <?php foreach ($sungsan_organization_group_options as $slug => $label) { ?>
                                <option value="<?php echo get_text($slug); ?>"<?php echo sungsan_selected($group_slug, $slug); ?>><?php echo get_text($label); ?></option>
                            <?php } ?>
                        </select>
                    </div>
                </div>

                <div class="ss-card-grid">
                    <div class="ss-field">
                        <label for="wr_2">공개 범위</label>
                        <select id="wr_2" name="wr_2" aria-describedby="ss-news-meta-help">
                            <?php foreach ($sungsan_visibility_options as $sungsan_visibility) { ?>
                                <option value="<?php echo get_text($sungsan_visibility); ?>"<?php echo sungsan_selected($visibility, $sungsan_visibility); ?>><?php echo get_text(sungsan_get_visibility_label($sungsan_visibility)); ?></option>
                            <?php } ?>
                        </select>
                    </div>
                    <div class="ss-field ss-event-date-field<?php echo $sungsan_show_event_fields ? '' : ' is-collapsed'; ?>" data-event-date-field>
                        <label for="wr_3">행사 시작일</label>
                        <input id="wr_3" name="wr_3" type="date" value="<?php echo get_text($sungsan_event_start_date); ?>" aria-describedby="ss-news-meta-help">
                    </div>
                    <div class="ss-field ss-event-date-field<?php echo $sungsan_show_event_fields ? '' : ' is-collapsed'; ?>" data-event-date-field>
                        <label for="wr_4">행사 종료일</label>
                        <input id="wr_4" name="wr_4" type="date" value="<?php echo get_text($sungsan_event_end_date); ?>" aria-describedby="ss-news-meta-help">
                    </div>
                </div>
            </div>

            <div class="ss-write-section ss-write-section-body">
                <div class="ss-write-section-heading">
                    <h2>본문</h2>
                </div>

                <div class="ss-field">
                    <label for="wr_content">본문 <span class="ss-required">필수</span></label>
                    <?php if ($sungsan_use_editor) { ?>
                        <div class="ss-editor <?php echo get_text($sungsan_editor_name); ?>"><?php echo $editor_html; ?></div>
                    <?php } else { ?>
                        <?php if ($sungsan_write_min || $sungsan_write_max) { ?>
                            <p id="char_cnt" class="ss-form-help" aria-live="polite"><span id="char_count"></span>글자</p>
                        <?php } ?>
                        <textarea id="wr_content" name="wr_content" required aria-describedby="ss-write-required-help<?php if ($sungsan_write_min || $sungsan_write_max) { ?> char_cnt<?php } ?>" <?php if ($sungsan_write_min || $sungsan_write_max) { ?>onkeyup="check_byte('wr_content', 'char_count');"<?php } ?>><?php echo get_text($sungsan_write_content); ?></textarea>
                    <?php } ?>
                </div>
            </div>

            <?php if ($sungsan_write_uses_files) { ?>
                <div class="ss-write-section ss-write-section-files">
                    <div class="ss-write-section-heading">
                        <h2>첨부 파일</h2>
                    </div>

                    <p id="ss-attachment-help" class="ss-form-help ss-attachment-help">사진·영상·문서 파일을 올릴 수 있습니다. 파일 한 개당 <?php echo number_format((int) $sungsan_upload_limit_mb); ?>MB 이하로 올려 주세요.</p>
                    <div class="ss-attachment-picker" data-attachment-picker hidden>
                        <span class="ss-attachment-dropmark" aria-hidden="true"></span>
                        <label class="ss-button secondary" for="ss-attachment-input">파일 선택</label>
                        <input type="file" id="ss-attachment-input" data-attachment-input accept="<?php echo get_text($sungsan_attachment_accept); ?>" aria-describedby="ss-attachment-help" multiple>
                        <span class="ss-attachment-hint">여러 개를 한 번에 고르거나, 이 영역으로 파일을 끌어다 놓을 수 있어요.</span>
                    </div>
                    <div class="ss-file-grid" data-attachment-grid>
                        <?php for ($i = 0; $i < $sungsan_write_file_count; $i++) { ?>
                            <?php
                            $sungsan_write_file = isset($sungsan_write_files[$i]) ? $sungsan_write_files[$i] : array();
                            $sungsan_write_file_exists = isset($sungsan_write_file['file']) ? $sungsan_write_file['file'] : '';
                            $sungsan_write_file_source = isset($sungsan_write_file['source']) ? $sungsan_write_file['source'] : '';
                            $sungsan_write_file_size = isset($sungsan_write_file['size']) ? $sungsan_write_file['size'] : '';
                            $sungsan_write_file_delete_id = 'bf_file_del_'.$i;
                            ?>
                            <div class="ss-field ss-file-field<?php echo ($i > 0 && $sungsan_write_file_exists === '') ? ' is-collapsed' : ''; ?>" data-attachment-field<?php echo ($i > 0 && $sungsan_write_file_exists === '') ? ' data-attachment-removable' : ''; ?>>
                                <label for="bf_file_<?php echo $i + 1; ?>">첨부 파일 <?php echo $i + 1; ?></label>
                                <div class="ss-file-input-row">
                                    <input type="file" name="bf_file[]" id="bf_file_<?php echo $i + 1; ?>" accept="<?php echo get_text($sungsan_attachment_accept); ?>" aria-describedby="ss-attachment-help">
                                    <button type="button" class="ss-file-clear" data-attachment-clear aria-label="이 첨부 비우기" hidden>✕</button>
                                </div>
                                <?php if ($sungsan_write_mode === 'u' && $sungsan_write_file_exists !== '') { ?>
                                    <div class="ss-existing-file">
                                        <p>
                                            <strong>현재 첨부</strong>
                                            <span><?php echo get_text($sungsan_write_file_source); ?></span>
                                            <?php if ($sungsan_write_file_size !== '') { ?><span><?php echo get_text($sungsan_write_file_size); ?></span><?php } ?>
                                        </p>
                                        <label class="ss-checkline" for="<?php echo get_text($sungsan_write_file_delete_id); ?>">
                                            <input type="checkbox" id="<?php echo get_text($sungsan_write_file_delete_id); ?>" name="bf_file_del[<?php echo $i; ?>]" value="1">
                                            이 파일 삭제
                                        </label>
                                    </div>
                                <?php } ?>
                            </div>
                        <?php } ?>
                    </div>
                </div>
            <?php } ?>

            <?php if ($sungsan_uses_captcha && $sungsan_captcha_html !== '') { ?>
                <div class="ss-field ss-captcha">
                    <?php echo $sungsan_captcha_html; ?>
                </div>
            <?php } ?>

            <div class="ss-action-bar">
                <button type="submit" id="btn_submit" accesskey="s" class="ss-button"><?php echo get_text($sungsan_submit_label); ?></button>
                <a class="ss-button secondary" href="<?php echo get_text($sungsan_cancel_url); ?>">취소</a>
            </div>
        </form>

        <script>
        (function() {
            var form = document.getElementById('fwrite');
            if (!form) {
                return;
            }

            var category = document.getElementById('ca_name');
            var eventFields = form.querySelectorAll('[data-event-date-field]');
            var eventCategory = <?php echo sungsan_json_encode($sungsan_event_category); ?>;
            var attachmentFields = form.querySelectorAll('[data-attachment-field]');
            var attachmentAdd = form.querySelector('[data-attachment-add]');

            function markDirty() {
                form.dataset.dirty = 'true';
            }

            function syncEventFields() {
                if (!category || !eventFields.length) {
                    return;
                }

                var shouldShow = category.value === eventCategory;
                eventFields.forEach(function(field) {
                    var input = field.querySelector('input');
                    var hasValue = input && input.value !== '';
                    field.classList.toggle('is-collapsed', !shouldShow && !hasValue);
                });
            }

            function nextCollapsedAttachment() {
                for (var i = 0; i < attachmentFields.length; i++) {
                    if (attachmentFields[i].classList.contains('is-collapsed')) {
                        return attachmentFields[i];
                    }
                }
                return null;
            }

            function syncAttachmentButton() {
                if (attachmentAdd) {
                    attachmentAdd.hidden = !nextCollapsedAttachment();
                }
            }

            if (category) {
                category.addEventListener('change', function() {
                    markDirty();
                    syncEventFields();
                });
                syncEventFields();
            }

            if (attachmentAdd) {
                attachmentAdd.addEventListener('click', function() {
                    var field = nextCollapsedAttachment();
                    if (!field) {
                        syncAttachmentButton();
                        return;
                    }

                    field.classList.remove('is-collapsed');
                    var revealedClear = field.querySelector('[data-attachment-clear]');
                    if (revealedClear && field.hasAttribute('data-attachment-removable')) {
                        revealedClear.hidden = false;
                    }
                    var input = field.querySelector('input[type="file"]');
                    if (input) {
                        input.focus();
                    }
                    syncAttachmentButton();
                });
                syncAttachmentButton();
            }

            // 첨부 — 한 번에 여러 개 선택 + 항목별 ✕ 삭제. 그누보드 bf_file[] 입력을 그대로 쓰고 UI만 보강.
            var attachmentStaging = form.querySelector('[data-attachment-input]');
            var attachmentPicker = form.querySelector('[data-attachment-picker]');
            var supportsFileAssign = (function() {
                try { return !!(new DataTransfer()); } catch (e) { return false; }
            })();

            Array.prototype.forEach.call(attachmentFields, function(field) {
                var input = field.querySelector('input[type="file"][name="bf_file[]"]');
                var clear = field.querySelector('[data-attachment-clear]');
                if (!input || !clear) {
                    return;
                }
                var removable = field.hasAttribute('data-attachment-removable');
                function syncClear() {
                    // 추가한 행은 펼쳐져 있으면 비어 있어도 ✕를 노출해 행 자체를 제거할 수 있게 한다.
                    // 기본 행은 파일이 있을 때만 ✕(파일 비우기)를 보여 준다.
                    if (removable && !field.classList.contains('is-collapsed')) {
                        clear.hidden = false;
                    } else {
                        clear.hidden = input.files.length === 0;
                    }
                }
                input.addEventListener('change', syncClear);
                clear.addEventListener('click', function() {
                    input.value = '';
                    if (supportsFileAssign) {
                        try { input.files = new DataTransfer().files; } catch (e) {}
                    }
                    if (removable) {
                        field.classList.add('is-collapsed');
                    }
                    markDirty();
                    syncClear();
                    syncAttachmentButton();
                });
                syncClear();
            });

            // 고른/끌어다 놓은 파일을 빈 bf_file[] 칸으로 한 개씩 분배한다(공용 함수).
            function distributeFiles(fileList) {
                var picked = Array.prototype.slice.call(fileList || []);
                if (!picked.length) {
                    return;
                }
                var overflow = false;
                picked.forEach(function(file) {
                    var targetField = null;
                    var targetInput = null;
                    Array.prototype.forEach.call(attachmentFields, function(slot) {
                        if (targetInput) {
                            return;
                        }
                        var slotInput = slot.querySelector('input[type="file"][name="bf_file[]"]');
                        if (slotInput && slotInput.files.length === 0) {
                            targetField = slot;
                            targetInput = slotInput;
                        }
                    });
                    if (!targetInput) {
                        overflow = true;
                        return;
                    }
                    var dt = new DataTransfer();
                    dt.items.add(file);
                    targetInput.files = dt.files;
                    targetField.classList.remove('is-collapsed');
                    var slotClear = targetField.querySelector('[data-attachment-clear]');
                    if (slotClear) {
                        slotClear.hidden = false;
                    }
                });
                markDirty();
                syncAttachmentButton();
                if (overflow) {
                    alert('첨부는 최대 ' + attachmentFields.length + '개까지 올릴 수 있어요. 일부 파일은 추가되지 않았습니다.');
                }
            }

            if (attachmentStaging && supportsFileAssign) {
                if (attachmentPicker) {
                    attachmentPicker.hidden = false;
                }
                attachmentStaging.addEventListener('change', function() {
                    distributeFiles(attachmentStaging.files);
                    attachmentStaging.value = '';
                });

                // 드래그앤드롭 — picker 영역에 파일을 끌어다 놓으면 같은 방식으로 분배한다.
                if (attachmentPicker) {
                    ['dragenter', 'dragover'].forEach(function(type) {
                        attachmentPicker.addEventListener(type, function(event) {
                            event.preventDefault();
                            event.stopPropagation();
                            if (event.dataTransfer) {
                                event.dataTransfer.dropEffect = 'copy';
                            }
                            attachmentPicker.classList.add('is-dragover');
                        });
                    });
                    ['dragleave', 'dragend'].forEach(function(type) {
                        attachmentPicker.addEventListener(type, function(event) {
                            event.preventDefault();
                            event.stopPropagation();
                            attachmentPicker.classList.remove('is-dragover');
                        });
                    });
                    attachmentPicker.addEventListener('drop', function(event) {
                        event.preventDefault();
                        event.stopPropagation();
                        attachmentPicker.classList.remove('is-dragover');
                        if (event.dataTransfer && event.dataTransfer.files) {
                            distributeFiles(event.dataTransfer.files);
                        }
                    });
                }
            }

            // 폼 어디에 파일을 떨어뜨려도 브라우저가 새 탭으로 열어 작성 내용이 유실되지 않게 막는다(검수).
            // picker 영역은 자체 드롭 핸들러가 처리하므로 건드리지 않는다.
            ['dragover', 'drop'].forEach(function(type) {
                form.addEventListener(type, function(event) {
                    if (attachmentPicker && event.target.closest && event.target.closest('[data-attachment-picker]')) {
                        return;
                    }
                    event.preventDefault();
                });
            });

            form.addEventListener('input', markDirty, true);
            form.addEventListener('change', markDirty, true);

            window.addEventListener('beforeunload', function(event) {
                if (form.dataset.dirty === 'true' && form.dataset.submitting !== 'true') {
                    event.preventDefault();
                    event.returnValue = '';
                }
            });
        })();

        function fwrite_submit(f)
        {
            <?php echo $sungsan_editor_js; ?>

            var subject = '';
            var content = '';

            $.ajax({
                url: g5_bbs_url + '/ajax.filter.php',
                type: 'POST',
                data: {
                    subject: f.wr_subject.value,
                    content: f.wr_content.value
                },
                dataType: 'json',
                async: false,
                cache: false,
                success: function(data) {
                    subject = data.subject;
                    content = data.content;
                }
            });

            if (subject) {
                alert('제목에 금지단어(' + subject + ')가 포함되어 있습니다.');
                f.wr_subject.focus();
                return false;
            }

            if (content) {
                alert('내용에 금지단어(' + content + ')가 포함되어 있습니다.');
                if (typeof ed_wr_content !== 'undefined') {
                    ed_wr_content.returnFalse();
                } else {
                    f.wr_content.focus();
                }
                return false;
            }

            if (document.getElementById('char_count')) {
                if (char_min > 0 || char_max > 0) {
                    var cnt = parseInt(check_byte('wr_content', 'char_count'), 10);

                    if (char_min > 0 && char_min > cnt) {
                        alert('본문은 ' + char_min + '글자 이상 입력해 주세요.');
                        return false;
                    }

                    if (char_max > 0 && char_max < cnt) {
                        alert('본문은 ' + char_max + '글자 이하로 입력해 주세요.');
                        return false;
                    }
                }
            }

            <?php echo $sungsan_captcha_js; ?>

            f.dataset.submitting = 'true';
            document.getElementById('btn_submit').disabled = true;

            return true;
        }
        </script>
    </div>
</section>
