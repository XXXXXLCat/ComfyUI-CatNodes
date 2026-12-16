/* IcNode template: the single Vue template string shared by every infinite-canvas node.
   Extracted verbatim from flow-node-view.js (P3 finite split, 2026-11-22). The only JS interpolation is
   genBarHtml(), imported here directly; there is no closure state. */
import { genBarHtml } from "./flow-gen-bar.js";

export const icNodeTemplate = `    <div class="icn" :class="['icn--' + data.role, { 'is-selected': selected, 'is-running': isRunningFrame, 'is-waiting': isWaiting, 'is-error': isError, 'is-muted': !!data.muted, 'is-ignored': !!data.ignored, 'icn--badge-title': badgeTitle, 'icn--studio': studioNode || materialNode }]" :style="rootStyle"
         @dblclick.stop="startEdit" @contextmenu="openNodeMenu">
      <div class="icn__head" :class="{ 'is-generating': isProgressing && data.status === 'running' }">
        <div v-if="isProgressing && data.status === 'running'" class="icn__head-progress"
             :style="{ width: Math.round((data.genProgress || 0) * 100) + '%' }"></div>
        <span v-if="renaming" :ref="setNameBox" class="icn__name icn__name--edit nodrag"
              contenteditable="true" spellcheck="false"
              @keydown="onNameKey" @paste="onNamePaste" @blur="commitRename"
              @dblclick.stop @pointerdown.stop @mousedown.stop></span>
        <template v-else>
          <span class="icn__name" @dblclick.stop="startRename">{{ displayTitle }}</span>
        </template>
        <span v-if="data.muted || data.ignored" class="icn__status-flag nodrag nopan"
              :class="{ 'is-muted': !!data.muted, 'is-ignored': !!data.ignored }"
              v-tip="data.muted ? $t('core.mutedDisabled') : $t('core.bypassedPassThrough')">
          <IcIcon :name="data.muted ? 'mute' : 'eye-off'" :size="13" />
        </span>
        <span class="icn__tag" data-node-tag>
          <button v-if="!tagInfo" class="icn__tag-add nodrag nopan" type="button"
                  v-tip="$t('core.addTag')" @click.stop="toggleTag">
            <IcIcon name="tag" :size="13" />
          </button>
          <button v-else class="icn__tag-chip nodrag nopan" type="button"
                  :style="{ background: tagInfo.color }" v-tip="$t('core.changeTag')"
                  @click.stop="toggleTag"><span class="icn__tag-chip-dot"></span><span class="icn__tag-chip-name">{{ $t(tagInfo.name) }}</span></button>
        </span>
      </div>
      <!-- Tag palette hangs off the node root: the header clips overflow, so
           the menu must be a sibling of .icn__head, not its child. -->
      <TagMenu v-if="tagOpen" :current="data.tag || ''" @pick="pickTag" />
      <div class="icn__body" :style="{ height: bodyH + 'px' }">
        <!-- Live generation progress (native ComfyUI WebSocket events, routed
             by prompt_id in core.js genProgress). The HEADER band carries the
             full-width progress fill (.icn__head-progress); the body shows the
             live sample preview (b_preview) with one text row floating on a
             bottom shade — step + phase left, percentage right. No sample yet:
             the body collapses to just that row (see bodyH / onGenPreviewLoad). -->
        <!-- Draggable like the rest of the node body: this card fills the whole
             body while generating, so keeping nodrag / pointerdown.stop here
             made the entire node un-draggable during generation. nopan stays
             (must not pan the canvas); dblclick.stop stays (no rename).
             The card has no interactive controls, so dragging is unambiguous.
             isProgressing (not isGen) so text generators get progress too. -->
        <div v-if="isProgressing && data.status === 'running'" class="icn__genprogress nopan"
             @dblclick.stop>
          <video v-if="data.genPreviewUrl && isVideoMime(data.genPreviewMime)" class="icn__gp-preview"
                 :src="data.genPreviewUrl" muted autoplay loop playsinline
                 @loadedmetadata="onGenPreviewLoad" />
          <img v-else-if="data.genPreviewUrl" class="icn__gp-preview" :src="data.genPreviewUrl"
               alt="" draggable="false" @load="onGenPreviewLoad" />
          <div v-if="data.genPreviewUrl" class="icn__gp-shade"></div>
          <div class="icn__gp-row">
            <span class="icn__gp-total">{{ $t('core.all') }}:
              <b>{{ Math.round((data.genTotalProgress || 0) * 100) }}%</b></span>
            <span class="icn__gp-current">
              <span>{{ $t('core.currentNodeLabel') }}:</span>
              <span class="icn__gp-curname">{{ data.genCurrentNodeName || data.genPhaseText || $t('core.generating') }}</span>
              <b>{{ Math.round((data.genCurrentNodeProgress || 0) * 100) }}%</b>
            </span>
          </div>
        </div>
        <!-- LoRA stack: a config-only node whose body uses the Studio
             bottom-sheet CSS (surface gradient, dark palette, 32px controls).
             Each row = enable switch / name select (opens the searchable
             picker) / weight stepper (minus · value · plus) / remove; trigger
             words and the Add LoRA button sit below. Height is content-driven
             from flow-lora-stack.js, so the card grows/shrinks with its rows. -->
        <div v-if="isLora" class="icn__lora nopan" @dblclick.stop
             :class="{ 'is-drop': loraDragOver }" @wheel.stop
             @dragover.prevent="onLoraDragOver($event)" @dragleave="onLoraDragLeave($event)"
             @drop.stop.prevent="onLoraDrop($event)">
          <div :ref="setLoraMainEl" class="icn__lp-main">
            <div class="icn__lp-head">
              <span class="icn__lp-title">{{ $t('core.enabledLorasStackOrder') }}</span>
              <button class="icn__lp-ibtn nodrag" type="button" :aria-label="$t('core.addLora')" :title="$t('core.addLora')"
                      @click.stop="addLora($event)">
                <IcIcon name="plus" :size="15" />
              </button>
            </div>
            <ul v-if="loras.length" class="lora-stack">
              <li v-for="(entry, i) in loras" :key="i" :class="{ 'is-off': entry.enabled === false }">
                <button class="icn__lp-switch nodrag" type="button" role="switch"
                        :aria-checked="entry.enabled !== false ? 'true' : 'false'"
                        :aria-label="entry.enabled === false ? $t('core.enableLora') : $t('core.disableLora')"
                        v-tip="entry.enabled === false ? $t('core.enableLora') : $t('core.disableLora')"
                        @click.stop="toggleLora(i)">
                  <span class="icn__lp-knob"></span>
                </button>
                <button class="icn__lp-sel nodrag" :class="{ 'is-open': loraSelIndex === i, 'is-empty': !entry.name }"
                        type="button" role="combobox" data-lora-sel
                        :aria-expanded="loraSelIndex === i ? 'true' : 'false'"
                        :aria-label="$t('core.selectLora')" :title="entry.name || $t('core.selectLora')"
                        @click.stop="toggleLoraSel(i, $event)">
                  <span class="icn__lp-selname">{{ shortLora(entry.name) || $t('core.selectLora') }}</span>
                  <IcIcon class="icn__lp-caret" name="chevron-down" :size="15" />
                </button>
                <span class="lora-strength">
                  <button class="icn__lp-wbtn nodrag" type="button" :title="$t('studio.loraLower')"
                          :aria-label="$t('studio.loraLowerFor', { name: shortLora(entry.name) })"
                          @click.stop="stepLora(i, -0.01)">
                    <IcIcon name="minus" :size="14" />
                  </button>
                  <input class="icn__lp-winput nodrag" type="text" inputmode="decimal" spellcheck="false"
                         :value="loraStrengthText(entry.strength)"
                         :aria-label="$t('studio.loraStrengthFor', { name: shortLora(entry.name) })"
                         @change.stop="setLoraStrength(i, $event.target.value)"
                         @keydown.enter.stop="$event.target.blur()" />
                  <button class="icn__lp-wbtn nodrag" type="button" :title="$t('studio.loraRaise')"
                          :aria-label="$t('studio.loraRaiseFor', { name: shortLora(entry.name) })"
                          @click.stop="stepLora(i, 0.01)">
                    <IcIcon name="plus" :size="14" />
                  </button>
                </span>
                <button class="icn__lp-ibtn nodrag" type="button" :title="$t('studio.loraRemove')"
                        :aria-label="$t('studio.loraRemoveName', { name: shortLora(entry.name) || $t('core.selectLora') })"
                        @click.stop="removeLora(i)">
                  <IcIcon name="trash-2" :size="15" />
                </button>
              </li>
            </ul>
            <p v-else class="lora-note">{{ $t('core.noLoraAddedYet') }}</p>
            <template v-if="enabledTriggers">
              <span class="icn__lp-sub">{{ $t('core.triggerWords') }}</span>
              <div class="icn__lp-triggers">{{ enabledTriggers }}</div>
            </template>
          </div>
        </div>
        <img v-else-if="hasMedia && displayKind === 'image'" class="icn__media" :src="url" alt="" draggable="false"
             @load="onImageLoad" />
        <video
          v-else-if="hasMedia && displayKind === 'video'"
          :ref="media.el" class="icn__media" :src="url" preload="metadata" playsinline
          @loadedmetadata="onVideoMeta"
        ></video>
        <template v-else-if="hasMedia && displayKind === 'audio'">
          <audio :ref="media.el" class="icn__wave-audio" :src="url" preload="metadata"></audio>
          <div class="icn__wave-host" :ref="wave.host"
               @pointerdown="wave.onDown($event)" @mousedown="wave.onMouseDown($event)"
               @pointermove="wave.onMove($event)" @pointerup="wave.onUp($event)"
               @pointercancel="wave.onUp($event)" @pointerleave="wave.onLeave($event)">
            <canvas :ref="wave.canvas" class="icn__wave"></canvas>
          </div>
        </template>
        <template v-else-if="showTextBody">
          <textarea v-if="editing" :ref="setEditor" v-model="draft"
                    class="icn__text-edit nodrag nopan" spellcheck="false"
                    @dblclick.stop @blur="commitEdit" @keydown="onEditKey"
                    @pointerdown.stop @mousedown.stop @wheel.stop></textarea>
          <div v-else class="icn__text" @dblclick.stop="startEdit" v-html="textHtml"></div>
          <button v-if="!editing && hasDisplayText" type="button"
                  class="icn__text-copy nodrag nopan" v-tip="$t('media.copyPlainText')"
                  :aria-label="$t('media.copyPlainText')"
                  @pointerdown.stop @mousedown.stop @dblclick.stop @click.stop="copyText">
            <IcIcon name="copy" :size="14" />
          </button>
          <button v-if="!editing && hasDisplayText" type="button"
                  class="icn__text-copy icn__text-translate nodrag nopan"
                  :class="{ 'is-active': !!translated && !translating }"
                  v-tip="translating ? $t('trans.translating') : (translated ? $t('trans.showOriginal') : $t('trans.toLanguage', { lang: targetLangName }))"
                  :aria-label="translating ? $t('trans.translating') : (translated ? $t('trans.showOriginal') : $t('trans.toLanguage', { lang: targetLangName }))"
                  @pointerdown.stop @mousedown.stop @dblclick.stop @click.stop="toggleTranslate">
            <i v-if="translating" class="icon-[lucide--loader-circle] animate-spin motion-reduce:animate-none text-xs" aria-hidden="true"></i>
            <IcIcon v-else name="translate" :size="14" />
          </button>
          <div v-if="!editing && !hasDisplayText" class="icn__gen-empty icn__gen-empty--ghost">
            <IcIcon :name="emptyIcon" :size="emptyIconSize" />
          </div>
        </template>
        <!-- Generate nodes never upload from the body: until they have a
             result they show only the glyph of their medium. Feeding one from
             the disk is the hover-row upload action (visible only while the
             input is free). -->
        <div v-else-if="isGen" v-show="data.status !== 'running'" class="icn__gen-empty"
             :style="studioNode || materialNode ? { '--ic-empty-size': emptyIconSize + 'px' } : null">
          <IcIcon :name="emptyIcon" :size="emptyIconSize" />
        </div>
        <button v-else class="icn__empty" type="button" v-tip="emptyHint" @click="pickFile">
          <IcIcon name="upload" :size="22" />
          <span class="icn__empty-line">{{ emptyHint }}{{$t('core.dropFile')}}</span>
        </button>
        <input v-if="!isLora && (!isGen || canUpload)" :ref="setFileInput" class="icn__file" type="file"
               :accept="acceptAttr" @change="onPicked" />

        <div v-if="bar" class="icn__bar nodrag" :ref="media.bar">
          <div class="icn__bar-left">
            <button class="icn__btn icn__btn--play" type="button" @click="media.toggle()" v-tip="media.playing.value ? $t('core.pause') : $t('core.play')" :aria-label="media.playing.value ? $t('core.pause') : $t('core.play')">
              <IcIcon :name="media.playing.value ? 'pause' : 'play'" :size="18" />
            </button>
            <span class="icn__time">
              <b>{{ media.timeText.value }}</b><i>/</i><b>{{ media.durationText.value }}</b>
            </span>
          </div>
          <div class="icn__slider icn__seek nodrag" tabindex="0" role="slider" :aria-label="$t('core.progress')"
               aria-valuemin="0" aria-valuemax="100">
            <span class="icn__slider-track"></span>
            <span class="icn__slider-fill"></span>
            <span class="icn__slider-thumb"></span>
          </div>
          <span class="icn__vol-group">
            <button class="icn__btn icn__btn--vol" type="button" @click="media.toggleMute()" v-tip="media.muteIcon.value === 'volume-x' ? $t('core.unmute') : $t('core.mute')" :aria-label="media.muteIcon.value === 'volume-x' ? $t('core.unmute') : $t('core.mute')">
              <IcIcon :name="media.muteIcon.value" :size="17" />
            </button>
            <div class="icn__slider icn__vol nodrag" tabindex="0" role="slider" :aria-label="$t('core.volume')"
                 aria-valuemin="0" aria-valuemax="100">
              <span class="icn__slider-track"></span>
              <span class="icn__slider-fill"></span>
              <span class="icn__slider-thumb"></span>
            </div>
          </span>
        </div>
      </div>

      <!-- Generate node: the body above is IDENTICAL to an asset node (media
           fills the frame, upload placeholder, corner grips, ports). Only when
           the node is selected does this full parameter PANEL appear BELOW the
           body — mirroring the reference video-generator node: a tab row, a
           prompt input area, and a compact bottom parameter bar with a round
           send button. It lives outside .icn__body so overflow:hidden can't
           clip it. -->
      <!-- VIDEO generator: reference layout (modes / wired assets / prompt /
           bottom bar with workflow + params + run). Other generators keep
           the compact panel below. Lives outside .icn__body so it isn't clipped. -->
      <div v-if="isGenVideo && !studioVideo" class="icn__genpanel icn__gpv nodrag nopan" @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
        <div class="icn__gpv-modes">
          <button v-for="m in topModes" :key="m" class="icn__gpv-mode"
                  :class="{ 'is-on': videoMode === m, 'is-disabled': !modeAvailable(m) }"
                  type="button"
                  @click.stop="setVideoMode(m)">{{ $cat(m) }}</button>
        </div>
        <!-- Wired assets: shared row (shared with the image & audio panels). -->
        <MediaSlots :slots="assetSlots" />
        <label v-if="promptTextFields.length" class="icn__gpv-label">{{ textAreaLabel(promptTextFields[0], 0) }}<span v-if="boxWiredAt(0)" class="icn__gpa-wired" v-tip="wiredTextAt(0)"> · {{$t('core.textNodeConnected')}}</span></label>
        <div class="icn__gpv-input">
          <!-- "@" picker: floats above the prompt box so it never fights the
               bottom parameter bar. mousedown is prevented on purpose — the
               textarea must keep focus while a suggestion is clicked. -->
          <div v-if="mention" class="icn__gpv-atmenu"
               @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
            <button v-for="(item, i) in mention.items" :key="item.key" type="button"
                    class="icn__gpv-atitem" :class="{ 'is-on': i === mention.index }"
                    @mouseenter="hoverMention(i)" @mousedown.prevent @click.stop="pickMention(item)">
              <span class="icn__gpv-atthumb">
                <img v-if="item.thumb" :src="item.thumb" alt="" draggable="false" />
                <IcIcon v-else :name="item.kind === 'audio' ? 'volume' : 'play'" :size="12" />
              </span>
              <span class="icn__gpv-atlabel">@{{ item.label }}</span>
              <span class="icn__gpv-atname">{{ item.name }}</span>
            </button>
          </div>
          <div ref="promptEl" class="icn__gpv-rich" :contenteditable="!boxDisabledAt(0)"
               :class="{ 'is-wired': !!boxWiredAt(0), 'is-disabled': boxDisabledAt(0) }" spellcheck="false"
               :data-placeholder="wiredTextAt(0) || (studioMode ? $t('core.describeWhatWantGenerateAdjust') : (noTextWorkflow ? $t('core.noWorkflowConnectedNoText') : $t('core.describeWhatWantGenerateAdjust')))"
               @input="onPromptInput" @keydown="onPromptKeydown" @blur="closeMention"
               @compositionstart="onComposeStart" @compositionend="onComposeEnd"
               @paste.prevent="onPromptPaste"
               @mouseover="onRefOver" @mouseout="onRefOut" @mouseleave="onRefOut"
               @pointerdown.stop @mousedown.stop @dblclick.stop></div>
          <!-- hover card for an inserted reference chip: exactly the slot
               thumbnail preview (same box, same media, same name strip),
               teleported into the canvas root because the panel is a
               transformed + clipped ancestor. -->
          <Teleport to="#infcanvas-root">
            <div v-if="refPreview" class="icn__gpv-preview icn__gpv-refprev"
                 :style="{ left: refPreview.left + 'px', top: refPreview.top + 'px' }"
                 @pointerdown.stop @mousedown.stop @wheel.stop>
              <img v-if="refPreview.kind === 'image' && refPreview.url"
                   class="icn__gpv-preview-media" :src="refPreview.url" alt="" draggable="false" />
              <video v-else-if="refPreview.kind === 'video' && refPreview.url"
                     class="icn__gpv-preview-media" :src="refPreview.url" autoplay loop playsinline></video>
              <template v-else-if="refPreview.kind === 'audio' && refPreview.url">
                <audio class="icn__gpv-preview-audio-hidden" :src="refPreview.url"
                       autoplay @loadedmetadata="onRefMeta"></audio>
                <div class="icn__gpv-preview-audio-meta">
                  <span class="icn__gpv-preview-audio-name">{{ refPreview.label }}</span>
                  <span class="icn__gpv-preview-audio-time">{{ refMetaDuration }}</span>
                </div>
              </template>
              <!-- media not reachable yet (thumb pending / asset removed) -->
              <img v-else-if="refPreview.thumb"
                   class="icn__gpv-preview-media" :src="refPreview.thumb" alt="" draggable="false" />
              <div v-else class="icn__gpv-preview-media icn__gpv-refprev-ph">{{ refPreview.label }}</div>
              <div v-if="refPreview.kind !== 'audio'" class="icn__gpv-preview-name">{{ refPreview.label }}</div>
            </div>
          </Teleport>
        </div>
        <!-- Any further exposed multiline-text fields get their own box,
             in the workflow's own order, right under the rich editor. -->
        <div v-if="promptTextFields.length > 1" class="icn__gpv-extras">
          <label v-for="(field, i) in promptTextFields.slice(1)" :key="fieldId(field)" class="icn__gpa-box">
            <span class="icn__gpa-label">{{ textAreaLabel(field, i + 1) }}<span v-if="boxWiredAt(i + 1)" class="icn__gpa-wired" v-tip="wiredTextAt(i + 1)"> · {{$t('core.textNodeConnected')}}</span></span>
            <textarea class="icn__gpa-area icn__gpa-area--b" :value="boxWiredAt(i + 1) ? wiredTextAt(i + 1) : textAreaValue(field, i + 1)"
                      :disabled="boxDisabledAt(i + 1)"
                      :class="{ 'is-wired': !!boxWiredAt(i + 1) }"
                      :placeholder="boxWiredAt(i + 1) ? wiredTextAt(i + 1) : $t('core.enterContent')" spellcheck="false"
                      @input="setTextArea(field, i + 1, $event.target.value)"
                      @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
          </label>
        </div>
        ${genBarHtml({ barClass: "icn__gpv-bar", wfTip: "$t('shortcuts.group.workflow')", sendClass: "icn__gpv-send" })}
      </div>

      <!-- AUDIO / TEXT generator: modes on top, prompt area(s), then the bottom
           bar — API selector on the LEFT, exposed API fields on the RIGHT. Both
           share this panel; only the mode row and the input areas differ. -->
      <div v-else-if="(isGenAudio && !studioMode) || isGenText" class="icn__genpanel icn__gpa nodrag nopan"
           @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
        <div class="icn__gpv-modes">
          <button v-for="m in topModes" :key="m" class="icn__gpv-mode"
                  :class="{ 'is-on': isGenText ? textMode === m : audioMode === m,
                            'is-disabled': isGenText ? !textModeAvailable(m) : !audioModeAvailable(m) }"
                  type="button" @click.stop="isGenText ? setTextMode(m) : setAudioMode(m)">{{ $cat(m) }}</button>
        </div>
        <!-- Wired assets (音频 only: 音乐翻唱 / 语音克隆 wait for one clip; the
             pure-prompt modes render nothing). Same row as the other two. -->
        <MediaSlots :slots="assetSlots" />
        <!-- Every exposed multiline-text field, in the workflow's own order,
             gets a box here with its own name above it. The first box keeps
             the rich prompt slot (wired text / core's promptMap); audio's
             second box keeps lyrics; the rest bind by field id. -->
        <div v-if="isGenText" class="icn__gpa-inputs">
          <label v-for="(field, i) in promptTextFields" :key="fieldId(field)" class="icn__gpa-box">
            <span class="icn__gpa-label">{{ textAreaLabel(field, i) }}
              <span v-if="boxWiredAt(i)" class="icn__gpa-wired" v-tip="wiredTextAt(i)">· {{$t('core.textNodeConnected')}}</span>
            </span>
            <textarea class="icn__gpa-area" :class="[i === 0 ? 'icn__gpa-area--a' : 'icn__gpa-area--b', { 'is-wired': !!boxWiredAt(i) }]"
                      :value="boxWiredAt(i) ? wiredTextAt(i) : textAreaValue(field, i)"
                      :disabled="boxDisabledAt(i)"
                      :placeholder="boxWiredAt(i) ? wiredTextAt(i) : (i === 0 ? (textMode === 'cat.speechToText'
                        ? $t('core.transcriptionHintsHint')
                        : $t('core.describeWhatWantGenerate')) : $t('core.enterContent'))" spellcheck="false"
                      @input="setTextArea(field, i, $event.target.value)"
                      @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
          </label>
          <label v-if="!promptTextFields.length" class="icn__gpa-box">
            <span class="icn__gpa-label">{{$t('core.textInputLabel')}}</span>
            <textarea class="icn__gpa-area icn__gpa-area--a" disabled
                      :placeholder="noWorkflow ? $t('core.noWorkflowConnected') : $t('core.workflowHasNoTextInput')" spellcheck="false"></textarea>
          </label>
        </div>
        <div v-else class="icn__gpa-inputs">
          <label v-for="(field, i) in promptTextFields" :key="fieldId(field)" class="icn__gpa-box">
            <span class="icn__gpa-label">{{ textAreaLabel(field, i) }}
              <span v-if="boxWiredAt(i)" class="icn__gpa-wired" v-tip="wiredTextAt(i)">· {{$t('core.textNodeConnected')}}</span>
            </span>
            <textarea class="icn__gpa-area" :class="[i === 0 ? 'icn__gpa-area--a' : 'icn__gpa-area--b', { 'is-wired': !!boxWiredAt(i) }]"
                      :value="boxWiredAt(i) ? wiredTextAt(i) : textAreaValue(field, i)"
                      :disabled="boxDisabledAt(i)"
                      :placeholder="boxWiredAt(i) ? wiredTextAt(i)
                        : (i === 0 ? $t(audioSlots.a.ph) : (i === 1 && isGenAudio ? $t(audioSlots.b.ph) : $t('core.enterContent')))"
                      spellcheck="false"
                      @input="setTextArea(field, i, $event.target.value)"
                      @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
          </label>
          <label v-if="!promptTextFields.length" class="icn__gpa-box">
            <span class="icn__gpa-label">{{$t('core.textInputLabel')}}</span>
            <textarea class="icn__gpa-area icn__gpa-area--a" disabled
                      :placeholder="noWorkflow ? $t('core.noWorkflowConnected') : $t('core.workflowHasNoTextInput')" spellcheck="false"></textarea>
          </label>
        </div>
        ${genBarHtml({ barClass: "icn__gpa-bar", wfTip: "$t('core.apiWorkflow') + wfLabel", sendClass: "icn__gp-send icn__gpa-send" })}
      </div>

      <div v-else-if="isGen" class="icn__genpanel nodrag nopan" :class="{ 'icn__gpv--studio': studioMode }" @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
        <!-- Universal node groups user workflows by the 7 top categories. -->
        <div v-if="isGenOmni && omniCategories.length > 1" class="icn__gpv-tops">
          <button v-for="g in omniCategories" :key="g" class="icn__gpv-top"
                  :class="{ 'is-on': omniCategory === g }"
                  type="button" @click.stop="setOmniCategory(g)">{{ $t(g) }}</button>
        </div>
        <!-- Medium generators keep their fine mode tabs; omni runs any picked
             workflow and therefore shows no mode row. -->
        <div v-if="!isGenOmni && !studioMode" class="icn__gpv-modes">
          <button v-for="m in topModes" :key="m" class="icn__gpv-mode"
                  :class="{ 'is-on': imageMode === m, 'is-disabled': !imageModeAvailable(m) }"
                  type="button"
                  @click.stop="setImageMode(m)">{{ $cat(m) }}</button>
        </div>
        <!-- Wired assets: the SAME row the video generator uses, so a node in
             图像编辑 / 图像放大 / 背景移除 shows WHICH image is feeding it
             instead of leaving the user to read the wire on the canvas. -->
        <MediaSlots v-if="!studioMode" :slots="assetSlots" />
        <label v-if="(promptTextFields.length && !studioMode) || (studioMode && boxWiredAt(0) && !studioAudio)" class="icn__gpv-label">{{ studioMode ? $t('field.prompt') : textAreaLabel(promptTextFields[0], 0) }}<span v-if="boxWiredAt(0)" class="icn__gpa-wired" v-tip="wiredTextAt(0)"> · {{$t('core.textNodeConnected')}}</span></label>
        <div v-if="!studioMode" class="icn__gpv-input">
          <!-- "@" picker + rich prompt box: identical to the video generator
               (same markup, same handlers, same chip hover card). -->
          <div v-if="mention" class="icn__gpv-atmenu"
               @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
            <button v-for="(item, i) in mention.items" :key="item.key" type="button"
                    class="icn__gpv-atitem" :class="{ 'is-on': i === mention.index }"
                    @mouseenter="hoverMention(i)" @mousedown.prevent @click.stop="pickMention(item)">
              <span class="icn__gpv-atthumb">
                <img v-if="item.thumb" :src="item.thumb" alt="" draggable="false" />
                <IcIcon v-else :name="item.kind === 'audio' ? 'volume' : 'play'" :size="12" />
              </span>
              <span class="icn__gpv-atlabel">@{{ item.label }}</span>
              <span class="icn__gpv-atname">{{ item.name }}</span>
            </button>
          </div>
          <div ref="promptEl" class="icn__gpv-rich" :contenteditable="!boxDisabledAt(0)"
               :class="{ 'is-wired': !!boxWiredAt(0), 'is-disabled': boxDisabledAt(0) }" spellcheck="false"
               :data-placeholder="wiredTextAt(0) || (noTextWorkflow ? $t('core.noWorkflowConnectedNoText') : (studioMode ? $t('core.describeWhatWantGenerate') : $t('core.describeWhatWantGenerateAdjust')))"
               @input="onPromptInput" @keydown="onPromptKeydown" @blur="closeMention"
               @compositionstart="onComposeStart" @compositionend="onComposeEnd"
               @paste.prevent="onPromptPaste"
               @mouseover="onRefOver" @mouseout="onRefOut" @mouseleave="onRefOut"
               @pointerdown.stop @mousedown.stop @dblclick.stop></div>
          <Teleport to="#infcanvas-root">
            <div v-if="refPreview" class="icn__gpv-preview icn__gpv-refprev"
                 :style="{ left: refPreview.left + 'px', top: refPreview.top + 'px' }"
                 @pointerdown.stop @mousedown.stop @wheel.stop>
              <img v-if="refPreview.kind === 'image' && refPreview.url"
                   class="icn__gpv-preview-media" :src="refPreview.url" alt="" draggable="false" />
              <video v-else-if="refPreview.kind === 'video' && refPreview.url"
                     class="icn__gpv-preview-media" :src="refPreview.url" autoplay loop playsinline></video>
              <template v-else-if="refPreview.kind === 'audio' && refPreview.url">
                <audio class="icn__gpv-preview-audio-hidden" :src="refPreview.url"
                       autoplay @loadedmetadata="onRefMeta"></audio>
                <div class="icn__gpv-preview-audio-meta">
                  <span class="icn__gpv-preview-audio-name">{{ refPreview.label }}</span>
                  <span class="icn__gpv-preview-audio-time">{{ refMetaDuration }}</span>
                </div>
              </template>
              <img v-else-if="refPreview.thumb"
                   class="icn__gpv-preview-media" :src="refPreview.thumb" alt="" draggable="false" />
              <div v-else class="icn__gpv-preview-media icn__gpv-refprev-ph">{{ refPreview.label }}</div>
              <div v-if="refPreview.kind !== 'audio'" class="icn__gpv-preview-name">{{ refPreview.label }}</div>
            </div>
          </Teleport>
        </div>
        <!-- Any further exposed multiline-text fields get their own box,
             in the workflow's own order, right under the rich editor. -->
        <div v-if="!studioMode && promptTextFields.length > 1" class="icn__gpv-extras">
          <label v-for="(field, i) in promptTextFields.slice(1)" :key="fieldId(field)" class="icn__gpa-box">
            <span class="icn__gpa-label">{{ textAreaLabel(field, i + 1) }}<span v-if="boxWiredAt(i + 1)" class="icn__gpa-wired" v-tip="wiredTextAt(i + 1)"> · {{$t('core.textNodeConnected')}}</span></span>
            <textarea class="icn__gpa-area icn__gpa-area--b" :value="boxWiredAt(i + 1) ? wiredTextAt(i + 1) : textAreaValue(field, i + 1)"
                      :disabled="boxDisabledAt(i + 1)"
                      :class="{ 'is-wired': !!boxWiredAt(i + 1) }"
                      :placeholder="boxWiredAt(i + 1) ? wiredTextAt(i + 1) : $t('core.enterContent')" spellcheck="false"
                      @input="setTextArea(field, i + 1, $event.target.value)"
                      @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
          </label>
        </div>
        <template v-if="studioMode">
          <div class="icn__st-main">
          <div class="icn__st-box" @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
            <div class="icn__st-pics pic-strip" :hidden="!studioRefs.length">
              <div v-for="r in studioPickViews" :key="r.id" class="pic-thumb"
                   :class="{ 'is-menu-open': stPop === 'role' && studioRolePick && studioRolePick.id === r.id }"
                   :data-role="r.kind === 'image' ? r.role : 'ref'"
                   :data-media="r.kind === 'image' ? null : r.kind"
                   :title="r.title"
                   @pointerenter="r.kind === 'audio' ? playStudioSound(r) : null"
                   @pointerleave="r.kind === 'audio' ? stopStudioSound() : null">
                <video v-if="r.kind === 'video'" :src="r.url" preload="metadata" tabindex="-1" :aria-label="r.label" playsinline muted></video>
                <span v-else-if="r.kind === 'audio'" class="pic-sound" role="img" :aria-label="r.label"><IcIcon :local="true" name="wave" :size="20" /></span>
                <img v-else :src="r.url" :alt="r.label" draggable="false" />
                <span class="pic-role"><template v-if="r.kind === 'video'"><IcIcon :local="true" name="play" :size="8" />{{ r.no }} · {{ r.seconds }}s</template><template v-else-if="r.kind === 'audio'">{{ r.no }} · {{ r.seconds }}s</template><template v-else>{{ r.tag || r.no }}</template></span>
                <span class="pic-use">
                  <button v-if="r.kind === 'image' && studioRoles.length > 1" class="ds-button" type="button" data-variant="textonly" data-size="icon-sm" aria-haspopup="menu" :aria-label="studioUseLabel" :title="studioUseLabel" data-st-pop="role" @click.stop="openStudioRole(r, $event)"><IcIcon :local="true" name="more" :size="14" /></button>
                  <button v-else class="ds-button" type="button" data-variant="textonly" data-size="icon-sm" aria-haspopup="dialog" :aria-label="$t('studio.trim') + ': ' + r.label" :title="$t('studio.trim')" data-st-pop="trim" :data-trims="r.id" @click.stop="openStudioClip(r, $event)"><IcIcon :local="true" name="scissors" :size="14" /></button>
                </span>
                <button class="ds-button" type="button" data-variant="textonly" data-size="icon-sm" :aria-label="$t('studio.removeItem', { name: r.label })" :title="$t('studio.removeItem', { name: r.label })" @click.stop="removeStudioPick(r.id)"><IcIcon :local="true" name="close" :size="12" /></button>
              </div>
              <button v-if="studioRefs.length > 1" class="ds-button" type="button" data-variant="textonly" data-size="icon" :aria-label="$t('studio.removeAll')" :title="$t('studio.removeAll')" @click.stop="clearStudioRefs()"><IcIcon :local="true" name="trash-2" :size="16" /></button>
            </div>
            <div class="icn__st-prompt">
              <textarea class="icn__st-textarea" :class="{ 'is-resized': stPromptH > 0 }" rows="2" spellcheck="false"
                :value="studioPromptValue" :disabled="studioPromptWired"
                :style="stPromptH ? { height: stPromptH + 'px' } : null"
                :placeholder="studioPromptWired ? studioPromptValue : $t('core.describeWhatWantGenerate')"
                :aria-label="$t('field.prompt')"
                @input="setStudioPrompt($event.target.value)"
                @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
              <button class="icn__st-grip" type="button" v-tip="$t('studio.resizeTip')"
                      :aria-label="$t('studio.resizeTip')"
                      @pointerdown.stop.prevent="onStudioGripDown($event)"
                      @pointermove.stop.prevent="onStudioGripMove($event)"
                      @pointerup.stop="onStudioGripUp($event)"
                      @pointercancel.stop="onStudioGripUp($event)"
                      @dblclick.stop.prevent="resetStudioPromptH()">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M10.5 5.5 5.5 10.5M10.5 9 9 10.5" /></svg>
              </button>
            </div>
            <div v-if="studioHasSecondBox" class="icn__st-prompt">
              <textarea class="icn__st-textarea" :class="{ 'is-resized': stLyricsH > 0 }" rows="2" spellcheck="false"
                :value="studioLyricsValue" :disabled="studioLyricsWired"
                :style="stLyricsH ? { height: stLyricsH + 'px' } : null"
                :placeholder="studioLyricsWired ? studioLyricsValue : $t('prompt.writeLyricsLineLineUse')"
                :aria-label="$t('field.lyrics')"
                @input="setStudioLyrics($event.target.value)"
                @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
              <button class="icn__st-grip" type="button" data-grip="lyrics" v-tip="$t('studio.resizeTip')"
                      :aria-label="$t('studio.resizeTip')"
                      @pointerdown.stop.prevent="onStudioGripDown($event)"
                      @pointermove.stop.prevent="onStudioGripMove($event)"
                      @pointerup.stop="onStudioGripUp($event)"
                      @pointercancel.stop="onStudioGripUp($event)"
                      @dblclick.stop.prevent="resetStudioPromptH('lyrics')">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M10.5 5.5 5.5 10.5M10.5 9 9 10.5" /></svg>
              </button>
            </div>
          </div>
          <div class="icn__st-rowbox" @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
            <button class="icn__st-rowarrow is-left" type="button" :hidden="stRowLeftHidden"
                    v-tip="$t('studio.rowEarlier')" :aria-label="$t('studio.rowEarlier')"
                    @click.stop="scrollStRow(-240)">
              <IcIcon :local="true" name="chevron-left" :size="14" />
            </button>
            <div ref="stRowEl" class="icn__st-row" @scroll.passive="syncStRowArrows">
            <button class="icn__st-btn" type="button" data-st-pop="model" role="button" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'model' ? 'true' : 'false'"
                    v-tip="$t('field.model')" :aria-label="$t('field.model')"
                    @click.stop="openStPop('model', $event)">
              <span class="model-face">
                <span class="model-logo" aria-hidden="true">
                  <img v-if="studioMakerLogo(studioInfo.maker)" :src="studioMakerLogo(studioInfo.maker)" alt="" />
                  <IcIcon v-else :local="true" name="ai-model" :size="14" />
                </span>
                <span class="model-name">{{ studioInfo.name }}</span>
                <IcIcon :local="true" name="chevron-down" :size="16" />
              </span>
            </button>
            <button v-if="studioText" class="icn__st-btn" type="button" data-st-pop="maxLength" :aria-haspopup="'dialog'"
                    :aria-expanded="stPop === 'maxLength' ? 'true' : 'false'"
                    v-tip="$t('field.maxLength')" :aria-label="$t('field.maxLength')"
                    @click.stop="openStPop('maxLength', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="ruler" :size="14" />
                <span class="model-name">{{ studioMaxLength }}</span>
              </span>
            </button>
            <button v-if="!studioAudio && !studioText" class="icn__st-btn" type="button" data-st-pop="ratio" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'ratio' ? 'true' : 'false'"
                    v-tip="$t('core.ratio')" :aria-label="$t('core.ratio')"
                    @click.stop="openStPop('ratio', $event)">
              <span class="model-face">
                <span class="ratio-shape">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect :x="studioRatioRect.x" :y="studioRatioRect.y" :width="studioRatioRect.w" :height="studioRatioRect.h" rx="1.5" /></svg>
                </span>
                <span class="model-name">{{ studioRatioWord(studioRatio) }}</span>
              </span>
            </button>
            <button v-if="studioSizes.length > 1" class="icn__st-btn" type="button" data-st-pop="size"
                    :aria-haspopup="'listbox'" :aria-expanded="stPop === 'size' ? 'true' : 'false'"
                    v-tip="$t('studio.size')" :aria-label="$t('studio.size')"
                    @click.stop="openStPop('size', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="gem" :size="14" />
                <span class="model-name">{{ studioSizeWord }}</span>
              </span>
            </button>
            <button v-if="studioVideo || studioAudio" class="ds-button icn__st-btn icn__st-duration" type="button" data-st-pop="duration"
                    data-size="md" aria-haspopup="dialog" :aria-expanded="stPop === 'duration' ? 'true' : 'false'"
                    v-tip="$t('studio.seconds')" :aria-label="$t('studio.seconds')"
                    @click.stop="openStPop('duration', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="clock" :size="14" />
                <span class="model-name">{{ studioSeconds }}s</span>
              </span>
            </button>
            <button class="icn__st-btn icn__st-seed" type="button" data-st-pop="seed" :aria-haspopup="'dialog'"
                    :aria-expanded="stPop === 'seed' ? 'true' : 'false'"
                    v-tip="$t('field.seed') + ' · ' + studioSeedModeLabel(studioSeedMode)"
                    :aria-label="$t('field.seed') + ' · ' + studioSeedModeLabel(studioSeedMode)"
                    @click.stop="openStPop('seed', $event)">
              <span class="model-face">
                <span class="seed-mark" aria-hidden="true">
                  <IcIcon :local="true" v-if="studioSeedMode === 'random'" name="shuffle" :size="14" />
                  <IcIcon :local="true" v-else-if="studioSeedMode === 'fixed'" name="pencil-off" :size="14" />
                  <template v-else-if="studioSeedMode === 'up'">+1</template>
                  <template v-else>−1</template>
                </span>
                <span class="model-name">{{ studioSeed === '' ? $t('field.seed') : studioSeed }}</span>
              </span>
            </button>
            <button v-if="studioThinkingAvailable" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioThinking ? 'true' : 'false'"
                    :data-variant="studioThinking ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('field.thinking')"
                    v-tip="$t('studio.thinkingTip')"
                    @click.stop="toggleStudioThinking()">
              <IcIcon :local="true" name="brain" :size="14" />
            </button>
            <button v-if="studioAudio" class="icn__st-btn" type="button" data-st-pop="format" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'format' ? 'true' : 'false'"
                    v-tip="$t('studio.format')" :aria-label="$t('studio.format')"
                    @click.stop="openStPop('format', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="save-plus" :size="14" />
                <span class="model-name">{{ studioFormat.toUpperCase() }}</span>
              </span>
            </button>
            <button v-if="studioTurboAvailable" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioTurbo ? 'true' : 'false'"
                    :data-variant="studioTurbo ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.turbo')"
                    v-tip="$t('studio.turboTip')"
                    @click.stop="toggleStudioTurbo()">
              <IcIcon :local="true" name="bolt" :size="14" />
            </button>
            <button class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioCleanup ? 'true' : 'false'"
                    :data-variant="studioCleanup ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.cleanup')"
                    v-tip="$t('studio.cleanupTip')"
                    @click.stop="toggleStudioCleanup()">
              <IcIcon :local="true" name="st-brush-cleaning" :size="14" />
            </button>
            <button v-if="studioInfo.writer" class="icn__st-btn" type="button" :aria-busy="stEnhancing ? 'true' : 'false'"
                    data-size="icon"
                    :aria-label="$t('studio.enhance')"
                    :disabled="stEnhancing || !!studioRunIssue" v-tip="$t('studio.enhanceTip')" @click.stop="studioEnhance()">
              <span class="cs-spin"></span><IcIcon :local="true" name="magic" :size="14" />
            </button>
            </div>
            <button class="icn__st-rowarrow is-right" type="button" :hidden="stRowRightHidden"
                    v-tip="$t('studio.rowLater')" :aria-label="$t('studio.rowLater')"
                    @click.stop="scrollStRow(240)">
              <IcIcon :local="true" name="chevron-right" :size="14" />
            </button>
          </div>
          <div class="icn__st-run" @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
            <button v-if="studioRunning" class="icn__st-cancel" type="button" v-tip="$t('core.cancelJob')" @click.stop="studioCancel()">{{ $t('api.cancel') }}</button>
            <button class="go" type="button" :disabled="studioRunning || !!studioRunIssue" @click.stop="studioRun()">{{ $t('studio.generate') }}</button>
          </div>
          </div>
          <p v-if="studioRunStatus || stUndo != null || stPendingEnhanced || studioRunning" class="status" :class="{ 'is-bad': !!studioRunIssue || stStatusBad || data.status === 'error' }">
            <span>{{ studioRunStatus }}</span>
            <button v-if="stUndo != null" class="icn__st-link" type="button" @click.stop="undoStudioEnhance()">{{ $t('studio.undo') }}</button>
            <button v-if="stPendingEnhanced" class="icn__st-link" type="button" @click.stop="applyPendingEnhanced()">{{ $t('studio.usePrompt') }}</button>
          </p>
        </template>
        <template v-else>${genBarHtml({ barClass: "icn__gp-bar", wfTip: "$t('core.apiWorkflow') + wfLabel", sendClass: "icn__gp-send" })}</template>
      </div>

      <!-- WidgetSelectDefault's listbox lives INSIDE .icn__gpa-pop (see
           genBarHtml): the generator panel already inverse-scales as a whole,
           so the list inherits it and needs no --ic-iz of its own. -->
      <!-- ValueControlPopover now lives inside .icn__gpa-pop (see genBarHtml):
           like the field list it inherits the panel's whole-panel --ic-iz. -->
      <!-- Studio popovers: model catalog, aspect ratio grid, quality size,
           seed + after-run mode, and the LoRAs stack manager. Teleported to
           #infcanvas-root and fixed-positioned in viewport px (the node panel
           is transformed/clipped; native popovers are top-layer cards). -->
      <Teleport to="#infcanvas-root">
        <div v-if="stPop" ref="stPopEl" class="icn__st-pop" :class="'icn__st-pop--' + stPop" :style="stPopStyle"
             @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop @click.stop>
          <template v-if="stPop === 'model'">
            <input ref="stSearchEl" v-model="stModelQuery" class="ds-input" type="text" spellcheck="false"
                   :placeholder="$t('studio.modelSearch')" :aria-label="$t('studio.modelSearch')" />
            <div class="model-list" role="listbox" :aria-label="$t('field.model')">
              <template v-if="studioFilteredModels.length">
                <div class="model-group">{{ $t('studio.groupOpen') }}</div>
                <button v-for="m in studioFilteredModels" :key="m.id" class="model-item" type="button" role="option"
                        :aria-selected="m.id === studioModel ? 'true' : 'false'"
                        @click.stop="pickStudioModel(m.id)">
                  <span class="model-logo" aria-hidden="true">
                    <img v-if="studioMakerLogo(m.maker)" :src="studioMakerLogo(m.maker)" alt="" />
                    <IcIcon v-else :local="true" name="ai-model" :size="14" />
                  </span>
                  <span class="model-text">
                    <span class="model-line">
                      <span class="model-name">{{ m.name }}</span>
                      <span v-if="m.tag === 'new'" class="model-tag">{{ $t('studio.tagNew') }}</span>
                    </span>
                    <span class="model-note">
                      <span v-for="f in studioModelFacts(m)" :key="f.icon + ':' + f.text" class="model-fact">
                        <IcIcon :local="true" :name="f.icon" :size="12" /><span v-if="f.text">{{ f.text }}</span>
                      </span>
                    </span>
                  </span>
                  <span class="model-maker">{{ m.maker }}</span>
                  <span class="model-check"><IcIcon :local="true" v-if="m.id === studioModel" name="st-check" :size="16" /></span>
                </button>
              </template>
              <p v-else class="model-none">{{ $t('studio.noModels') }}</p>
            </div>
          </template>
          <template v-else-if="stPop === 'ratio'">
            <div class="pop-title">{{ $t('studio.ratioTitle') }}</div>
            <div class="pop-grid" :style="{ '--cols': 2 }">
              <button v-for="opt in studioRatioOptions" :key="opt.value" class="model-item" type="button" role="option"
                      :aria-selected="opt.value === studioRatio ? 'true' : 'false'"
                      :aria-label="opt.value + ', ' + studioRatioWord(opt.value)"
                      @click.stop="pickStudioRatio(opt.value)">
                <span class="ratio-shape">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect :x="opt.rect.x" :y="opt.rect.y" :width="opt.rect.w" :height="opt.rect.h" rx="1.5" /></svg>
                </span>
                <span class="ratio-value">{{ studioRatioWord(opt.value) }}</span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'duration'">
            <div class="scrub-head">
              <span class="pop-title">{{ $t('studio.seconds') }}</span>
              <b class="scrub-now">{{ studioSeconds }}s</b>
            </div>
            <input class="ds-slider" type="range" :min="studioMinSeconds" :max="studioMaxSeconds" step="1"
                   :value="studioSeconds" :aria-label="$t('studio.seconds')"
                   @input.stop="setStudioSeconds($event.target.value)"
                   @change.stop="setStudioSeconds($event.target.value)" />
            <div class="scrub-ends">
              <span>{{ studioMinSeconds }}s</span>
              <span>{{ studioMaxSeconds }}s</span>
            </div>
          </template>
          <template v-else-if="stPop === 'maxLength'">
            <div class="scrub-head">
              <span class="pop-title">{{ $t('field.maxLength') }}</span>
              <b class="scrub-now">{{ studioMaxLength }}</b>
            </div>
            <input class="ds-slider" type="range" :min="studioMaxLengthMin" :max="studioMaxLengthMax" step="1"
                   :value="studioMaxLength" :aria-label="$t('field.maxLength')"
                   v-tip="$t('studio.maxLengthTip')"
                   @input.stop="setStudioMaxLength($event.target.value)"
                   @change.stop="setStudioMaxLength($event.target.value)" />
            <div class="scrub-ends">
              <span>{{ studioMaxLengthMin }}</span>
              <span>{{ studioMaxLengthMax }}</span>
            </div>
          </template>
          <template v-else-if="stPop === 'size'">
            <div class="pop-title">{{ $t('studio.size') }}</div>
            <button v-for="sz in studioSizes" :key="sz" class="model-item" type="button" role="option"
                    :aria-selected="sz === studioSize ? 'true' : 'false'"
                    @click.stop="pickStudioSize(sz)">
              <span class="ratio-value">{{ String(sz).toUpperCase() }}</span>
              <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="sz === studioSize" name="st-check" :size="16" /></span>
            </button>
          </template>
          <template v-else-if="stPop === 'format'">
            <div class="pop-title">{{ $t('studio.format') }}</div>
            <div role="listbox">
              <button v-for="fmt in studioAudioFormats" :key="fmt" class="model-item" type="button" role="option"
                      :aria-selected="fmt === studioFormat ? 'true' : 'false'"
                      @click.stop="pickStudioFormat(fmt)">
                <span class="ratio-value">{{ fmt.toUpperCase() }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="fmt === studioFormat" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'seed'">
            <div class="pop-title">{{ $t('field.seed') }}</div>
            <input class="ds-input" type="text" inputmode="numeric" spellcheck="false"
                   :value="studioSeed" :aria-label="$t('field.seed')" :placeholder="$t('studio.random')"
                   @input="onStudioSeedInput($event)" />
            <div class="pop-title">{{ $t('studio.seedAfter') }}</div>
            <div role="listbox">
              <button v-for="m in studioSeedModes" :key="m.value" class="model-item" type="button" role="option"
                      :aria-selected="m.value === studioSeedMode ? 'true' : 'false'"
                      @click.stop="pickStudioSeedMode(m.value)">
                <span class="seed-mark" aria-hidden="true">
                  <IcIcon :local="true" v-if="m.value === 'random'" name="shuffle" :size="14" />
                  <IcIcon :local="true" v-else-if="m.value === 'fixed'" name="pencil-off" :size="14" />
                  <template v-else-if="m.value === 'up'">+1</template>
                  <template v-else>−1</template>
                </span>
                <span class="ratio-value">{{ studioSeedModeLabel(m.value) }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="m.value === studioSeedMode" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'role'">
            <div v-if="studioRolePick && studioRolePick.w && studioRolePick.h" class="pop-title">{{ studioRolePick.w }} × {{ studioRolePick.h }}</div>
            <div class="pop-title">{{ $t('studio.useAs') }}</div>
            <button v-for="role in studioRoles" :key="role" class="model-item" type="button" role="menuitemradio"
                    :aria-checked="studioRolePick && studioRolePick.role === role ? 'true' : 'false'"
                    @click.stop="pickStudioRole(role)">
              <span class="ratio-value">{{ studioRoleLabel(role) }}</span>
              <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="studioRolePick && studioRolePick.role === role" name="st-check" :size="16" /></span>
            </button>
          </template>
          <template v-else-if="stPop === 'clip' && studioClipPick">
            <div class="clip-head">
              <span class="pop-title">{{ studioClipLabel }}</span>
              <span class="pop-title">{{ studioClipPick.kind === 'audio' ? clockText(studioClipPick.duration) : studioClipPick.w + ' × ' + studioClipPick.h }}</span>
            </div>
            <audio v-if="studioClipPick.kind === 'audio'" ref="trimPlayerEl" :src="studioClipPick.url" loop controls
                   :aria-label="studioClipLabel"
                   @playing="onStudioPlayerPlay" @timeupdate="onStudioPlayerTime" @seeked="onStudioPlayerSeek"></audio>
            <video v-else ref="trimPlayerEl" :src="studioClipPick.url" loop playsinline autoplay controls muted
                   :style="{ height: studioClipPlayerHeight }"
                   :aria-label="studioClipLabel"
                   @playing="onStudioPlayerPlay" @timeupdate="onStudioPlayerTime" @seeked="onStudioPlayerSeek"></video>
            <div class="trim" :title="studioTrimTitle"
                 @pointerdown.stop="onStudioTrimDown" @pointermove.stop="onStudioTrimMove"
                 @pointerup.stop="onStudioTrimUp" @pointercancel.stop="onStudioTrimCancel"
                 @keydown.stop="onStudioTrimKey">
              <div class="trim-rail">
                <canvas ref="trimFilmEl" class="trim-film" aria-hidden="true"></canvas>
                <div class="trim-off" :style="studioTrimOffStyle('start')"></div>
                <div class="trim-off after" :style="studioTrimOffStyle('end')"></div>
                <div class="trim-keep" :style="studioTrimKeepStyle"></div>
                <i class="trim-play" :style="studioTrimPlayStyle"></i>
                <span class="trim-grip from" data-edge="start" role="slider" tabindex="0"
                      :aria-label="$t('studio.trimStart')" v-bind="studioTrimAria.start" :style="studioTrimGripStyle('start')"></span>
                <span class="trim-grip to" data-edge="end" role="slider" tabindex="0"
                      :aria-label="$t('studio.trimEnd')" v-bind="studioTrimAria.end" :style="studioTrimGripStyle('end')"></span>
              </div>
            </div>
            <p class="trim-note">
              <span><b>{{ studioTrimNote.length }} s</b> {{ $t('studio.trimSelected') }}</span>
              <span>{{ studioTrimNote.range }}</span>
            </p>
            <label v-if="studioClipPick.kind === 'video' && studioClipPick.heard" class="ds-check-label icn__st-trim-sound-label">
              <input type="checkbox" class="ds-checkbox" data-track="reference-sound"
                     :checked="studioClipPick.sound !== false" @change="setStudioClipSound($event.target.checked)" />
              <span>{{ $t('studio.useSound') }}</span>
            </label>
          </template>
        </div>
      </Teleport>

      <!-- LoRA name picker: node-local popover inside .icn (scales with the
           canvas and moves with the node), anchored under the row's select or
           the Add LoRA button and flipped up near the window bottom. Search
           stays pinned above the scrollable name list like the native picker. -->
      <div v-if="isLora && loraSelIndex != null" class="icn__lora-menu nodrag nopan" :style="loraSelStyle" data-lora-menu
           @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
        <div class="lora-search">
          <IcIcon name="search" :size="15" />
          <input :ref="setLoraSearchEl" v-model="loraQuery" type="text" class="lora-search-input"
                 :placeholder="$t('core.searchLora')" :aria-label="$t('studio.loraSearch')"
                 spellcheck="false" @keydown.stop @keydown.escape.stop="closeLoraSel" />
        </div>
        <div class="lora-options" role="listbox" :aria-label="$t('core.searchLora')">
          <button v-for="name in filteredLoraOptions" :key="name" class="model-item" type="button" role="option"
                  :class="{ 'is-on': loraSelName(loraSelIndex) === name }"
                  :aria-selected="loraSelName(loraSelIndex) === name ? 'true' : 'false'"
                  :title="name" @click.stop="pickLoraSel(name)">
            <span class="lora-name">{{ name }}</span>
            <span class="model-check"><IcIcon v-if="loraSelName(loraSelIndex) === name" name="check" :size="16" /></span>
          </button>
          <p v-if="loraMenuNote" class="model-none" role="status">{{ loraMenuNote }}</p>
        </div>
      </div>

      <div class="icn__tools">
        <button v-for="action in actions" :key="action.key" class="icn__tool" type="button"
                :data-action="action.key" :class="{ 'icn__tool--danger': action.key === 'delete' }"
                v-tip="action.tip || action.label" :aria-label="action.tip || action.label"
                @pointerdown.stop @mousedown.stop @dblclick.stop @click.stop="onAction(action.key, $event)"><IcIcon v-if="action.icon" class="icn__tool-icon" :name="action.icon" :size="14" /><span>{{ action.label }}</span></button>
      </div>

      <Handle v-if="isGen" id="in" type="target" :position="'left'" :style="{ top: handleTop(0) }" />
      <Handle v-if="isText && !data.assetOnly" id="text" type="target" :position="'left'" :style="{ top: handleTop(0) }" />
      <Handle id="out" type="source" :position="'right'" :style="{ top: handleTop(0) }" />

      <div class="icn__rz icn__rz--nw nodrag" @pointerdown="onResizeDown($event, 'nw')" :class="{ 'is-active': resizing === 'nw' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
      <div class="icn__rz icn__rz--ne nodrag" @pointerdown="onResizeDown($event, 'ne')" :class="{ 'is-active': resizing === 'ne' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
      <div class="icn__rz icn__rz--sw nodrag" @pointerdown="onResizeDown($event, 'sw')" :class="{ 'is-active': resizing === 'sw' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
      <div class="icn__rz icn__rz--se nodrag" @pointerdown="onResizeDown($event, 'se')" :class="{ 'is-active': resizing === 'se' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
    </div>
`;
